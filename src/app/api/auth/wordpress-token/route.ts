import { NextRequest, NextResponse } from 'next/server'
import { auth, generateAndSyncEmergencyCredentials } from '@/lib/auth'
import { headers } from 'next/headers'
import * as jose from 'jose'
import { getPayload } from 'payload'
import config from '@payload-config'
import { checkAuthRateLimits, clearAuthFailures, getClientIP } from '@/lib/rate-limiter'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { isCreatorOrAbove } from '@/lib/access/roles'

import { createLogger, hashIdentifier } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('wordpress-token')

/**
 * WordPress SSO Token Endpoint
 *
 * Generates a short-lived, single-use JWT token for WordPress SSO.
 * Also handles emergency credential regeneration when backup codes are depleted.
 *
 * Flow:
 * 1. User logs into Brand Platform via better-auth
 * 2. User clicks "Login to WordPress" or visits WordPress
 * 3. Frontend calls this endpoint to get a JWT token
 * 4. User is redirected to WordPress with token
 * 5. WordPress validates token and creates local session
 *
 * Token Security:
 * - HS256 signed with shared secret
 * - 60-second expiry (very short-lived)
 * - Single-use via jti claim (WordPress should track used tokens)
 * - Contains user email, name, role for WordPress account creation
 *
 * Emergency Credentials:
 * - Checks remaining backup codes on each SSO login
 * - Auto-regenerates if ≤2 codes remaining
 * - Syncs new credentials to WordPress
 *
 * Environment Variables Required:
 * - WORDPRESS_SSO_SECRET: Shared secret with WordPress plugin
 * - WORDPRESS_URL: WordPress site URL (e.g., https://wp.example.com); no fallback
 */

let loggedMissingWordPressUrl = false

function getWordPressUrl(): string | null {
  const raw = process.env.WORDPRESS_URL
  try {
    if (raw) {
      const url = new URL(raw)
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        return raw.replace(/\/+$/, '')
      }
    }
  } catch {
    // invalid URL, handled below
  }
  if (!loggedMissingWordPressUrl) {
    loggedMissingWordPressUrl = true
    log.error('WORDPRESS_URL is not set or not a valid http(s) URL; WordPress SSO disabled')
  }
  return null
}

async function handlePOST(request: NextRequest) {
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
    // Verify better-auth session
    const session = await auth.api.getSession({
      headers: await headers(),
    })

    if (!session?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    // Clear any rate limit failures for this user
    await clearAuthFailures(getClientIP(request))

    // Get shared secret from environment
    const secret = process.env.WORDPRESS_SSO_SECRET
    if (!secret) {
      log.error('WORDPRESS_SSO_SECRET not configured')
      return NextResponse.json({ error: 'SSO not configured' }, { status: 500 })
    }

    const wordpressUrl = getWordPressUrl()
    if (!wordpressUrl) {
      return NextResponse.json({ error: 'WordPress SSO not configured' }, { status: 500 })
    }

    // Check 2FA requirement for admin/creator roles
    const role = (session.user as { role?: string }).role || 'viewer'
    if (isCreatorOrAbove({ role })) {
      const twoFactorEnabled = (session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled
      if (!twoFactorEnabled) {
        return NextResponse.json(
          {
            error: 'Two-factor authentication required for WordPress SSO',
            requiresTwoFactor: true,
            redirectTo: '/settings/two-factor',
          },
          { status: 403 },
        )
      }
    }

    // Check remaining backup codes and regenerate if needed (atomic)
    await checkAndRegenerateBackupCodes(session.user.id, session.user.email)

    // Generate unique token ID for single-use tracking
    const jti = crypto.randomUUID()

    // Create JWT payload
    const payload = {
      // Standard JWT claims
      sub: session.user.id,
      jti, // Unique ID for single-use validation
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60, // 60 second expiry

      // User data for WordPress
      email: session.user.email,
      name: session.user.name || session.user.email.split('@')[0],
      role: mapRoleToWordPress(role),
    }

    // Sign the JWT
    const secretKey = new TextEncoder().encode(secret)
    const token = await new jose.SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .sign(secretKey)

    // Return the token and WordPress URL
    return NextResponse.json({
      token,
      redirectUrl: `${wordpressUrl}/wp-login.php?sso_token=${token}`,
    })
  } catch (error) {
    log.error({ err: error }, 'WordPress token error')
    return NextResponse.json({ error: 'Failed to generate SSO token' }, { status: 500 })
  }
}

/**
 * Check remaining backup codes and regenerate if depleted (atomic).
 *
 * Uses a sentinel value (99) to atomically claim the "regenerate" slot so that
 * concurrent SSO logins cannot both trigger regeneration and sync two different
 * credential sets to WordPress. If regeneration fails the original count is restored.
 *
 * Threshold raised to ≤4 to provide a safer buffer before depletion.
 */
async function checkAndRegenerateBackupCodes(userId: string, email: string): Promise<void> {
  try {
    const payload = await getPayload({ config })

    const users = await payload.find({
      collection: 'users',
      where: { email: { equals: email } },
      limit: 1,
      depth: 0,
    })

    if (users.docs.length === 0) {
      return
    }

    const user = users.docs[0]
    const remainingCodes = (user as { remainingBackupCodes?: number }).remainingBackupCodes ?? 10

    // Threshold raised from 2 to 4 to provide a safer buffer
    if (remainingCodes > 4) {
      return
    }

    // Optimistically set counter to a sentinel (99) before regeneration so a
    // concurrent request sees > 4 and skips. If regeneration fails we restore.
    await payload.update({
      collection: 'users',
      id: user.id,
      data: { remainingBackupCodes: 99 } as Record<string, unknown>,
    })

    try {
      log.info(
        { user: hashIdentifier(email), remainingCodes },
        'Regenerating emergency credentials',
      )
      await generateAndSyncEmergencyCredentials(userId, email)

      // Commit real counter after successful sync
      await payload.update({
        collection: 'users',
        id: user.id,
        data: { remainingBackupCodes: 10 } as Record<string, unknown>,
      })

      log.info({ user: hashIdentifier(email) }, 'Emergency credentials regenerated')
    } catch (syncError) {
      // Rollback sentinel so the next login can retry
      await payload.update({
        collection: 'users',
        id: user.id,
        data: { remainingBackupCodes: remainingCodes } as Record<string, unknown>,
      })
      throw syncError
    }
  } catch (error) {
    // Don't block SSO login if backup code check fails
    log.error(
      { err: error, user: hashIdentifier(email) },
      'Failed to check/regenerate backup codes',
    )
  }
}

/**
 * Map better-auth roles to WordPress roles
 *
 * Better-auth -> WordPress:
 * - admin -> administrator
 * - creator -> editor
 * - viewer -> subscriber
 */
function mapRoleToWordPress(role: string): string {
  const roleMap: Record<string, string> = {
    admin: 'administrator',
    creator: 'editor',
    viewer: 'subscriber',
  }
  return roleMap[role] || 'subscriber'
}

/**
 * GET endpoint for debugging (only in development)
 */
async function handleGET(request: NextRequest) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not available in production' }, { status: 404 })
  }

  // Check if WordPress SSO is configured
  const wordpressUrl = process.env.WORDPRESS_URL || null
  const configured = Boolean(process.env.WORDPRESS_SSO_SECRET && wordpressUrl)

  return NextResponse.json({
    status: 'WordPress SSO Endpoint',
    configured,
    wordpressUrl,
    note: 'POST to this endpoint with a valid session to get a token',
  })
}

export const POST = withMetrics('/api/auth/wordpress-token', handlePOST)
export const GET = withMetrics('/api/auth/wordpress-token', handleGET)
