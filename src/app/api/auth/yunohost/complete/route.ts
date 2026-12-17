import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import {
  getPendingSession,
  deletePendingSession,
  getUserTotpSecret,
  claimTotpCode,
  isTotpCodeUsed,
} from '@/lib/yunohost-pending-sessions'
import {
  getClientIP,
  checkUserLockout,
  recordAuthFailure,
  clearAuthFailures,
} from '@/lib/rate-limiter'
import { symmetricDecrypt } from 'better-auth/crypto'
import { createOTP } from '@better-auth/utils/otp'
import { applyInvitationToUser } from '@/lib/invitation-helpers'
import { isSubAdminOrAbove } from '@/lib/access/roles'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('complete')

/**
 * Sign a cookie value the same way better-call does:
 *   encodeURIComponent(value + '.' + base64(HMAC-SHA256(value, secret)))
 */
async function signCookieValue(value: string, secret: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, enc.encode(value))
  const b64 = btoa(String.fromCharCode(...new Uint8Array(signature)))
  return encodeURIComponent(`${value}.${b64}`)
}

/**
 * POST /api/auth/yunohost/complete
 *
 * Verifies the user's TOTP code after OIDC SSO login (Branch A flow).
 *
 * Flow:
 * 1. Read __Host-yunohost_pending cookie
 * 2. Look up pending session by ID (5-min TTL)
 * 3. Rate limit / lockout check (per userId)
 * 4. Validate TOTP code (6-digit, numeric, not recently used)
 * 5. On success:
 *    a. Create a proper better-auth session for the user
 *    b. Sign and set session cookie
 *    c. Delete pending session record
 *    d. Write SsoAuditLog (stage: totp_verified)
 *    e. Return { redirect: '/dashboard' }
 * 6. On failure: record auth failure, return 401
 */

const unavailable = () =>
  NextResponse.json(
    { error: 'Service temporarily unavailable' },
    { status: 503, headers: { 'Retry-After': '5' } },
  )

async function handlePOST(request: NextRequest) {
  const response401 = (message: string) => NextResponse.json({ error: message }, { status: 401 })

  // Check feature flag
  const rawSettings = await getPlatformSettings()
  const { yunohostSsoEnabled } = resolveSettings(rawSettings)
  if (!yunohostSsoEnabled) {
    return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
  }

  // Read pending session cookie
  const pendingId = request.cookies.get('__Host-yunohost_pending')?.value
  if (!pendingId || !/^[0-9a-f-]{36}$/.test(pendingId)) {
    return response401('Missing or invalid pending session')
  }

  // Look up pending session
  const pendingSession = await getPendingSession(pendingId)
  if (!pendingSession) {
    return response401('Pending session not found or expired')
  }

  const { userId } = pendingSession

  // Rate limit / lockout check by userId
  const lockout = await checkUserLockout(userId)
  if (lockout.unavailable) return unavailable()
  if (!lockout.allowed) {
    const retryAfterMs = lockout.msBeforeNext
    return NextResponse.json(
      { error: 'Account temporarily locked', retryAfter: Math.ceil(retryAfterMs / 1000) },
      { status: 429 },
    )
  }

  // Parse and validate request body
  let totpCode: string
  try {
    const body = await request.json()
    totpCode = String(body?.code ?? '')
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  if (!/^\d{6}$/.test(totpCode)) {
    return NextResponse.json({ error: 'TOTP code must be 6 digits' }, { status: 400 })
  }

  // TOTP replay check (before verification to avoid timing oracle)
  let replayed: boolean
  try {
    replayed = await isTotpCodeUsed(userId, totpCode)
  } catch (error) {
    log.error({ err: error }, 'TOTP replay store error, failing closed')
    return unavailable()
  }
  if (replayed) {
    const replayFailResult = await recordAuthFailure(userId)
    if (!replayFailResult.allowed) {
      await deletePendingSession(pendingId)
      const lockedRes = NextResponse.json(
        {
          error: 'Account temporarily locked',
          retryAfter: Math.ceil(replayFailResult.msBeforeNext / 1000),
        },
        { status: 429 },
      )
      lockedRes.cookies.set('__Host-yunohost_pending', '', {
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        path: '/',
        maxAge: 0,
      })
      return lockedRes
    }
    return response401('Code already used')
  }

  // Look up encrypted TOTP secret
  const encryptedSecret = await getUserTotpSecret(userId)
  if (!encryptedSecret) {
    return response401('Two-factor not configured')
  }

  // Decrypt the TOTP secret
  const secret = await symmetricDecrypt({
    key: process.env.BETTER_AUTH_SECRET!,
    data: encryptedSecret,
  })

  // Verify TOTP code (window: 1 allows ±1 period = ±30s drift)
  const valid = await createOTP(secret).verify(totpCode)

  if (!valid) {
    const failResult = await recordAuthFailure(userId)
    if (!failResult.allowed) {
      await deletePendingSession(pendingId)
      const lockedRes = NextResponse.json(
        {
          error: 'Account temporarily locked',
          retryAfter: Math.ceil(failResult.msBeforeNext / 1000),
        },
        { status: 429 },
      )
      lockedRes.cookies.set('__Host-yunohost_pending', '', {
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        path: '/',
        maxAge: 0,
      })
      return lockedRes
    }
    return response401('Invalid TOTP code')
  }

  // Code is valid — claim it atomically so concurrent requests cannot reuse it
  let claimed: boolean
  try {
    claimed = await claimTotpCode(userId, totpCode)
  } catch (error) {
    log.error({ err: error }, 'TOTP replay store error, failing closed')
    return unavailable()
  }
  if (!claimed) return response401('Code already used')
  await clearAuthFailures(userId)

  // ── Handle invitation if present (Branch A) ────────────────────────────────
  const payload = await getPayload({ config })
  if (pendingSession.invitationId) {
    try {
      const invitation = await payload.findByID({
        collection: 'invitations',
        id: pendingSession.invitationId,
        depth: 0,
      })

      if (invitation) {
        const applyResult = await applyInvitationToUser(payload, invitation, userId)
        if (!applyResult.success) {
          log.error({ err: applyResult.error }, 'Failed to apply invitation')
          // Don't fail the login — user can still access the platform
        } else {
          log.info('Invitation applied successfully')
        }
      }
    } catch (error) {
      log.error({ err: error }, 'Invitation application error')
      // Don't fail the login
    }
  }

  // Create a proper better-auth session for the user
  const ctx = await auth.$context
  const session = await ctx.internalAdapter.createSession(userId)

  // Sign the session token using the same HMAC-SHA256 algorithm as better-call
  const cookieName = ctx.authCookies.sessionToken.name
  const signedToken = await signCookieValue(session.token, ctx.secret)
  const isProduction = process.env.NODE_ENV === 'production'
  const maxAge = ctx.sessionConfig?.expiresIn ?? 60 * 60 * 24 * 7 // 7 days default
  const secureFlag = isProduction ? '; Secure' : ''
  const cookieHeader = `${cookieName}=${signedToken}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secureFlag}`

  // Delete the pending session record
  await deletePendingSession(pendingId)

  // Fetch user to determine redirect destination and for audit log.
  // Hoisted outside the audit try/catch so the role is available for the redirect.
  // Default to 'viewer' so a fetch failure never accidentally grants dashboard access.
  // Note: payload instance already initialized above for invitation handling
  let userRole: string = 'viewer'
  let userEmail: string | undefined
  try {
    const payloadUser = await payload.findByID({
      collection: 'users',
      id: userId,
      depth: 0,
    })
    userRole = payloadUser.role ?? 'viewer'
    userEmail = payloadUser.email
  } catch {
    // Non-critical: role fetch failure — defaults keep the user out of /dashboard
  }

  // Write audit log (non-critical)
  if (userEmail) {
    try {
      const ip = getClientIP(request)
      const userAgent = request.headers.get('user-agent') ?? undefined

      await payload.create({
        collection: 'sso-audit-log',
        data: {
          email: userEmail,
          method: 'yunohost_oidc',
          success: true,
          stage: 'totp_verified',
          ipAddress: ip !== 'unknown' ? ip : undefined,
          userAgent,
        },
      })
    } catch {
      // Non-critical audit log failure
    }
  }

  // Admins and sub-admins go to the admin dashboard; all other roles land on the homepage
  const redirectPath = isSubAdminOrAbove({ role: userRole }) ? '/dashboard' : '/'

  // Return the redirect target; client will follow it
  const res = NextResponse.json({ redirect: redirectPath }, { status: 200 })
  res.headers.set('Set-Cookie', cookieHeader)
  res.headers.set('Cache-Control', 'no-store')

  // Remove the pending session cookie.
  // Must use explicit Set-Cookie header with Secure + Path=/ to satisfy __Host- prefix rules.
  // res.cookies.delete() omits these attributes, causing browsers to reject the header.
  res.headers.append(
    'Set-Cookie',
    '__Host-yunohost_pending=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Strict',
  )

  return res
}

export const POST = withMetrics('/api/auth/yunohost/complete', handlePOST)
