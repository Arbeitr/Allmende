import { hashInvitationToken } from '@/lib/invitation-token'
import { NextRequest, NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { hashPassword } from 'better-auth/crypto'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { createPendingSession } from '@/lib/yunohost-pending-sessions'
import { getClientIP, checkYunohostFinalizeRateLimit } from '@/lib/rate-limiter'
import crypto from 'crypto'

import { createLogger } from '@/lib/logger'
import { securityEvent } from '@/lib/security-events'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('finalize')

/**
 * GET /api/auth/yunohost/finalize
 *
 * Called by better-auth's generic-oauth callback after successful OIDC validation.
 * This is the `callbackURL` set in the Server Action that initiates OIDC.
 *
 * Security invariant: even with a valid OIDC provider account, users must present
 * their TOTP device to access Brand Platform.
 *
 * Flow:
 * - Branch A (user already has 2FA enabled):
 *   1. Sign out the OIDC session (revoke immediately)
 *   2. Create a pending session record (5-min TTL)
 *   3. Set __Host-yunohost_pending cookie
 *   4. Write SsoAuditLog (stage: oidc_validated)
 *   5. Redirect to /auth/yunohost/2fa
 *
 * - Branch B (JIT provisioned user, no 2FA yet):
 *   1. Set user role to yunohost_setup via Payload local API
 *   2. Generate random setup password
 *   3. Set __Host-yunohost_setup_pw cookie (5-min)
 *   4. Set __Host-yunohost_2fa_setup sentinel cookie (1h)
 *   5. Redirect to /settings/two-factor?setup_required=1
 */
async function handleGET(request: NextRequest) {
  // Use the public app URL for all redirects. BETTER_AUTH_URL must be set to
  // the public-facing domain (e.g. https://platform.qupils.queerdev.de) in
  // production. Falling back to request.url only works when Next.js can
  // reconstruct the public URL from proxy headers.
  const appBase = process.env.BETTER_AUTH_URL || request.url

  // Rate limit by IP
  const ip = getClientIP(request)
  const rateLimitResult = await checkYunohostFinalizeRateLimit(ip)
  if (!rateLimitResult.allowed) {
    const reason = rateLimitResult.unavailable ? 'sso_failed' : 'rate_limited'
    return NextResponse.redirect(new URL(`/login?yunohost_error=${reason}`, appBase))
  }

  // Check feature flag
  const rawSettings = await getPlatformSettings()
  const { yunohostSsoEnabled } = resolveSettings(rawSettings)
  if (!yunohostSsoEnabled) {
    return NextResponse.redirect(new URL('/login?yunohost_error=disabled', appBase))
  }

  // Read the OIDC session better-auth just created
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session?.user) {
    return NextResponse.redirect(new URL('/login?yunohost_error=session_missing', appBase))
  }

  // Recency check: session must be very new (≤ 60 seconds)
  const sessionAge = Date.now() - new Date(session.session.createdAt).getTime()
  if (sessionAge > 60_000) {
    return NextResponse.redirect(new URL('/login?yunohost_error=session_expired', appBase))
  }

  const userId = session.user.id
  const userEmail = session.user.email
  const oidcSub = (session.user as Record<string, unknown>).sub as string | undefined

  // Query the DB directly — session.user.twoFactorEnabled is not reliably populated
  // after a genericOAuth OIDC login, so reading it from the session object always
  // returns undefined and causes Branch B to re-run after TOTP setup is complete.
  const authCtx = await auth.$context
  const dbUser = await authCtx.internalAdapter.findUserById(userId)
  const twoFactorEnabled = (dbUser as { twoFactorEnabled?: boolean })?.twoFactorEnabled === true

  const reqHeaders = await headers()
  const userAgent = reqHeaders.get('user-agent') ?? undefined
  const ipAddress = ip !== 'unknown' ? ip : undefined

  const payload = await getPayload({ config })

  // ── Check for invitation context ───────────────────────────────────────────
  const invitationToken = request.cookies.get('__Host-yunohost_invitation')?.value
  let invitationId: number | undefined
  let invitationBrandId: number | undefined

  if (invitationToken) {
    try {
      // Validate invitation exists and is pending
      const invitationResult = await payload.find({
        collection: 'invitations',
        where: {
          and: [
            { tokenHash: { equals: hashInvitationToken(invitationToken) } },
            { status: { equals: 'pending' } },
          ],
        },
        limit: 1,
        depth: 0,
      })

      if (invitationResult.docs.length > 0) {
        const invitation = invitationResult.docs[0]

        // Security: verify email matches invitation
        if (invitation.email !== userEmail) {
          securityEvent('sso_failure', {
            severity: 'warning',
            subject: userEmail,
            message: 'OIDC email does not match invitation email',
            details: { reason: 'invitation_email_mismatch' },
          })
          // Clear cookie and continue without invitation context
          const errorResponse = NextResponse.redirect(
            new URL('/login?yunohost_error=invitation_email_mismatch', appBase),
          )
          errorResponse.cookies.set('__Host-yunohost_invitation', '', {
            httpOnly: true,
            secure: true,
            sameSite: 'strict',
            path: '/',
            maxAge: 0,
          })
          return errorResponse
        }

        // Check expiry
        if (new Date(invitation.expiresAt) < new Date()) {
          log.info('Invitation expired, clearing cookie')
          // Mark as expired and clear cookie
          await payload.update({
            collection: 'invitations',
            id: invitation.id,
            data: { status: 'expired' },
            overrideAccess: true,
          })
          const errorResponse = NextResponse.redirect(
            new URL('/login?yunohost_error=invitation_expired', appBase),
          )
          errorResponse.cookies.set('__Host-yunohost_invitation', '', {
            httpOnly: true,
            secure: true,
            sameSite: 'strict',
            path: '/',
            maxAge: 0,
          })
          return errorResponse
        }

        // Valid invitation — extract context
        invitationId = invitation.id
        invitationBrandId =
          invitation.brand != null
            ? typeof invitation.brand === 'object'
              ? (invitation.brand as { id: number }).id
              : (invitation.brand as number)
            : undefined

        log.info({ invitationId, brandId: invitationBrandId }, 'Valid invitation found')
      } else {
        log.info('Invalid invitation token, clearing cookie')
      }
    } catch (error) {
      log.error({ err: error }, 'Invitation validation error')
      // Continue without invitation context
    }
  }

  // Sign out the OIDC session immediately — users MUST re-authenticate via our
  // secure 2FA flow. Session is only created again after TOTP verification.
  try {
    await auth.api.signOut({ headers: reqHeaders })
  } catch {
    // Non-fatal: session sign-out failure just means the cookie may persist briefly
  }

  if (twoFactorEnabled) {
    // ── Branch A: user already has 2FA ──────────────────────────────────────
    const pendingId = await createPendingSession(userId, invitationId, invitationBrandId)

    // Write audit log
    try {
      await payload.create({
        collection: 'sso-audit-log',
        data: {
          email: userEmail,
          method: 'yunohost_oidc',
          success: false,
          stage: 'oidc_validated',
          oidcSub: oidcSub ?? undefined,
          ipAddress,
          userAgent,
        },
      })
    } catch {
      // Non-critical audit log failure — proceed
    }

    const response = NextResponse.redirect(new URL('/auth/yunohost/2fa', appBase))
    response.headers.set('Cache-Control', 'no-store')

    // Set pending session cookie (__Host- prefix enforces Secure + HttpOnly + Path=/)
    response.cookies.set('__Host-yunohost_pending', pendingId, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 5 * 60, // 5 minutes
    })

    // Defensively clear Branch B setup cookies in case completeYunohostSetup()
    // didn't fully clear them through the OIDC round-trip (e.g. browser race).
    // Without this, the middleware guard would redirect the user back to the
    // setup page instead of letting them proceed to 2FA verification.
    response.cookies.set('__Host-yunohost_2fa_setup', '', {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 0,
    })
    response.cookies.set('__Host-yunohost_setup_pw', '', {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 0,
    })

    return response
  } else {
    // ── Branch B: JIT provisioned user, needs to set up 2FA ─────────────────
    // Privileged accounts must not be demoted; they enable 2FA via password login instead.
    const currentRole = (dbUser as { role?: string } | null)?.role
    if (currentRole && !['viewer', 'yunohost_setup'].includes(currentRole)) {
      await authCtx.internalAdapter.deleteSession(session.session.token)
      return NextResponse.redirect(new URL('/login?yunohost_error=2fa_required', appBase))
    }

    // Block all data access until TOTP is configured. better-auth is the source of truth
    // for roles (payload-auth-strategy syncs it into Payload on every request), so the
    // restricted role must be set there or it is reverted on the next request.
    try {
      await authCtx.internalAdapter.updateUser(userId, { role: 'yunohost_setup' })
      const payloadUsers = await payload.find({
        collection: 'users',
        where: { email: { equals: userEmail } },
        limit: 1,
      })
      if (payloadUsers.docs.length > 0) {
        await payload.update({
          collection: 'users',
          id: payloadUsers.docs[0].id,
          data: { role: 'yunohost_setup' },
        })
      }
    } catch (error) {
      // Fail closed: without the restricted role the session would have full data access
      log.error({ err: error }, 'Failed to restrict Branch B user')
      await authCtx.internalAdapter.deleteSession(session.session.token)
      return NextResponse.redirect(new URL('/login?yunohost_error=sso_failed', appBase))
    }

    // Generate a one-time setup password so the client can call twoFactor.enable
    const setupPassword = crypto.randomBytes(32).toString('hex')

    // Create a temporary credentials account so better-auth's twoFactor.enable()
    // can verify the setupPassword (it always requires a credential account).
    // This account is deleted by completeYunohostSetup() after TOTP enrollment.
    const hashedSetupPw = await hashPassword(setupPassword)
    // Remove any pre-existing credential account (idempotent for retried flows)
    const existingAccounts = await authCtx.internalAdapter.findAccounts(userId)
    const existingCred = existingAccounts?.find(
      (a: { providerId: string; id: string }) => a.providerId === 'credential',
    )
    if (existingCred) {
      await authCtx.internalAdapter.deleteAccount(existingCred.id)
    }
    await authCtx.internalAdapter.linkAccount({
      accountId: userEmail,
      providerId: 'credential',
      userId,
      password: hashedSetupPw,
    })

    // Write audit log
    try {
      await payload.create({
        collection: 'sso-audit-log',
        data: {
          email: userEmail,
          method: 'yunohost_oidc',
          success: false,
          stage: 'oidc_validated',
          oidcSub: oidcSub ?? undefined,
          ipAddress,
          userAgent,
        },
      })
    } catch {
      // Non-critical
    }

    // For Branch B with invitation: store invitation context in pending session
    // (Branch B users don't have a pendingId yet, so we'll handle invitation
    // in completeYunohostSetup after they finish 2FA enrollment)
    // Store invitation context for later retrieval (we'll create pending session after 2FA setup)
    const setupPendingId = invitationId
      ? await createPendingSession(userId, invitationId, invitationBrandId)
      : null

    const response = NextResponse.redirect(
      new URL('/settings/two-factor?setup_required=1', appBase),
    )
    response.headers.set('Cache-Control', 'no-store')

    // If invitation context exists, store the pending session ID
    if (setupPendingId) {
      response.cookies.set('__Host-yunohost_pending', setupPendingId, {
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        path: '/',
        maxAge: 60 * 60, // 1 hour (matches __Host-yunohost_2fa_setup)
      })
    }

    // Setup password — 5 minutes, used once to call twoFactor.enable
    response.cookies.set('__Host-yunohost_setup_pw', setupPassword, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 5 * 60,
    })

    // Sentinel cookie — tells middleware to redirect to 2FA setup page
    response.cookies.set('__Host-yunohost_2fa_setup', '1', {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 60 * 60, // 1 hour
    })

    return response
  }
}

export const GET = withMetrics('/api/auth/yunohost/finalize', handleGET)
