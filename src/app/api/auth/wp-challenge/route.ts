/**
 * WordPress SSO Challenge-Response Endpoint
 *
 * Handles the secure login flow when WordPress redirects users to Brand Platform
 * for authentication. This is the "online" login path when Brand Platform is available.
 *
 * FLOW:
 * 1. WordPress generates challenge (nonce + timestamp + HMAC)
 * 2. WordPress redirects user to this endpoint with challenge
 * 3. User authenticates on Brand Platform (password + 2FA if enabled)
 * 4. Brand Platform validates challenge and generates signed response token
 * 5. User redirected back to WordPress with response token
 * 6. WordPress validates response and creates session
 *
 * SECURITY:
 * - Challenge includes HMAC signature to prevent tampering
 * - Challenge expires after 5 minutes
 * - Response token is short-lived (60 seconds)
 * - No credentials are transmitted to WordPress
 */

import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import * as jose from 'jose'
import * as crypto from 'crypto'
import {
  checkAuthRateLimits,
  getClientIP,
  recordAuthFailure,
  clearAuthFailures,
} from '@/lib/rate-limiter'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { getWordPressVerificationSecrets, verifyWordPressSignature } from '@/lib/wordpress-secrets'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('wp-challenge')

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Challenge validity window (5 minutes)
const CHALLENGE_VALIDITY_MS = 5 * 60 * 1000

// Response token validity (60 seconds)
const RESPONSE_TOKEN_VALIDITY_SEC = 60

interface ChallengePayload {
  nonce: string
  timestamp: number
  callback: string
  signature: string
}

/**
 * GET /api/auth/wp-challenge
 *
 * Entry point for WordPress SSO login.
 * Validates challenge from WordPress and redirects to login if needed.
 */
async function handleGET(request: Request) {
  // Feature flag guard
  const rawSettings = await getPlatformSettings()
  const { wordpressSsoEnabled } = resolveSettings(rawSettings)
  if (!wordpressSsoEnabled) {
    return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)

  // Extract challenge parameters
  const nonce = searchParams.get('nonce')
  const timestamp = searchParams.get('timestamp')
  const callback = searchParams.get('callback')
  const signature = searchParams.get('signature')

  // Validate required parameters
  if (!nonce || !timestamp || !callback || !signature) {
    return NextResponse.json({ error: 'Missing required challenge parameters' }, { status: 400 })
  }

  // Validate challenge
  const validationError = validateChallenge({
    nonce,
    timestamp: parseInt(timestamp, 10),
    callback,
    signature,
  })

  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 })
  }

  // Check if user is already authenticated
  const headersList = await headers()
  const session = await auth.api.getSession({
    headers: headersList,
  })

  if (session?.user) {
    // User is authenticated, generate response token and redirect
    return await generateResponseAndRedirect(session.user, callback, nonce)
  }

  // User not authenticated - redirect to login with challenge preserved
  const loginUrl = new URL('/login', process.env.BETTER_AUTH_URL || request.url)
  loginUrl.searchParams.set('redirect', 'wordpress-sso')
  loginUrl.searchParams.set('nonce', nonce)
  loginUrl.searchParams.set('timestamp', timestamp)
  loginUrl.searchParams.set('callback', callback)
  loginUrl.searchParams.set('signature', signature)

  return NextResponse.redirect(loginUrl.toString())
}

/**
 * POST /api/auth/wp-challenge
 *
 * Called after successful login to generate response token.
 * Frontend calls this after authentication completes.
 */
async function handlePOST(request: Request) {
  // Feature flag guard
  const rawSettings = await getPlatformSettings()
  const { wordpressSsoEnabled } = resolveSettings(rawSettings)
  if (!wordpressSsoEnabled) {
    return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
  }

  // Rate limiting
  const rateLimitResponse = await checkAuthRateLimits(request)
  if (rateLimitResponse) {
    return rateLimitResponse
  }

  try {
    const body = await request.json()
    const { nonce, timestamp, callback, signature } = body

    // Validate required parameters
    if (!nonce || !timestamp || !callback || !signature) {
      return NextResponse.json({ error: 'Missing required challenge parameters' }, { status: 400 })
    }

    // Validate challenge
    const validationError = validateChallenge({
      nonce,
      timestamp: parseInt(timestamp, 10),
      callback,
      signature,
    })

    if (validationError) {
      const ip = getClientIP(request)
      await recordAuthFailure(ip)
      return NextResponse.json({ error: validationError }, { status: 400 })
    }

    // Verify user is authenticated
    const headersList = await headers()
    const session = await auth.api.getSession({
      headers: headersList,
    })

    if (!session?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    // Check 2FA requirement for admin/sub-admin roles
    const role = (session.user as { role?: string }).role
    if (role === 'admin' || role === 'sub-admin' || role === 'editor') {
      const twoFactorEnabled = (session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled
      if (!twoFactorEnabled) {
        // 2FA required but not enabled - redirect to 2FA setup
        return NextResponse.json(
          {
            error: 'Two-factor authentication required',
            requiresTwoFactor: true,
            redirectTo: '/settings/security',
          },
          { status: 403 },
        )
      }
    }

    // Clear any failure records on successful auth
    const ip = getClientIP(request)
    await clearAuthFailures(ip)

    // Generate response token
    const responseToken = await generateResponseToken(
      {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name ?? undefined,
        role: (session.user as { role?: string | null }).role ?? undefined,
      },
      callback,
      nonce,
    )

    // Return redirect URL with token
    const redirectUrl = new URL(callback)
    redirectUrl.searchParams.set('sso_response', responseToken)

    return NextResponse.json({
      success: true,
      redirectUrl: redirectUrl.toString(),
    })
  } catch (error) {
    log.error({ err: error }, 'Error processing challenge')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * Validate challenge from WordPress
 */
function validateChallenge(challenge: ChallengePayload): string | null {
  if (getWordPressVerificationSecrets().length === 0) {
    return 'SSO not configured'
  }

  // Check timestamp validity (5 minute window)
  const now = Date.now()
  const challengeTime = challenge.timestamp
  if (Math.abs(now - challengeTime) > CHALLENGE_VALIDITY_MS) {
    return 'Challenge expired'
  }

  // Verify callback URL is from allowed WordPress site
  const allowedWordPressUrl = process.env.WORDPRESS_URL
  if (allowedWordPressUrl) {
    try {
      const callbackUrl = new URL(challenge.callback)
      const allowedUrl = new URL(allowedWordPressUrl)
      if (callbackUrl.origin !== allowedUrl.origin) {
        return 'Invalid callback URL'
      }
    } catch {
      return 'Malformed callback URL'
    }
  }

  // Verify HMAC signature
  if (
    !verifyWordPressSignature(
      `${challenge.nonce}:${challenge.timestamp}:${challenge.callback}`,
      challenge.signature,
    )
  ) {
    return 'Invalid challenge signature'
  }

  return null
}

/**
 * Generate signed response token for WordPress
 */
async function generateResponseToken(
  user: { id: string; email: string; name?: string; role?: string },
  callback: string,
  challengeNonce: string,
): Promise<string> {
  const secret = process.env.WORDPRESS_SSO_SECRET
  if (!secret) {
    throw new Error('WORDPRESS_SSO_SECRET not configured')
  }

  const secretKey = new TextEncoder().encode(secret)

  const token = await new jose.SignJWT({
    sub: user.id,
    email: user.email,
    name: user.name || '',
    role: (user as { role?: string }).role || 'viewer',
    type: 'sso_response',
    challenge_nonce: challengeNonce,
    callback: callback,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${RESPONSE_TOKEN_VALIDITY_SEC}s`)
    .setJti(crypto.randomUUID())
    .sign(secretKey)

  return token
}

/**
 * Generate response and redirect back to WordPress
 */
async function generateResponseAndRedirect(
  user: { id: string; email: string; name?: string },
  callback: string,
  nonce: string,
): Promise<NextResponse> {
  try {
    const responseToken = await generateResponseToken(user, callback, nonce)

    const redirectUrl = new URL(callback)
    redirectUrl.searchParams.set('sso_response', responseToken)

    return NextResponse.redirect(redirectUrl.toString())
  } catch (error) {
    log.error({ err: error }, 'Error generating response')
    return NextResponse.json({ error: 'Failed to generate response token' }, { status: 500 })
  }
}

export const GET = withMetrics('/api/auth/wp-challenge', handleGET)
export const POST = withMetrics('/api/auth/wp-challenge', handlePOST)
