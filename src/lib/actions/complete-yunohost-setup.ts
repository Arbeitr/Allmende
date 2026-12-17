'use server'

import { auth } from '@/lib/auth'
import { headers, cookies } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getPendingSession, deletePendingSession } from '@/lib/yunohost-pending-sessions'
import { applyInvitationToUser } from '@/lib/invitation-helpers'

import { createLogger } from '@/lib/logger'

const log = createLogger('complete-yunohost-setup')

/**
 * Server Action: Complete OIDC SSO JIT-provisioned user setup
 *
 * Called after a newly-provisioned SSO user has successfully enrolled TOTP.
 * Upgrades the user's role from 'yunohost_setup' to 'viewer' (or invitation role if applicable),
 * applies invitation if present, then destroys the temporary better-auth session so the user
 * re-authenticates via the full OIDC + TOTP flow (Branch A).
 *
 * Security: Only succeeds if the current session's role is 'yunohost_setup'.
 * This prevents abuse by regular users.
 */
export async function completeYunohostSetup(): Promise<{ success: boolean; error?: string }> {
  const reqHeaders = await headers()
  const cookieStore = await cookies()

  // 1. Get current session
  const session = await auth.api.getSession({ headers: reqHeaders })
  if (!session?.user) {
    return { success: false, error: 'Not authenticated' }
  }

  // 2. Verify role guard — only yunohost_setup users may call this
  const role = (session.user as { role?: string }).role
  if (role !== 'yunohost_setup') {
    return { success: false, error: 'Unauthorized' }
  }

  const userId = session.user.id
  const payload = await getPayload({ config })
  const authCtx = await auth.$context

  // Never complete setup unless TOTP is actually enrolled
  const dbUser = await authCtx.internalAdapter.findUserById(userId)
  if ((dbUser as { twoFactorEnabled?: boolean } | null)?.twoFactorEnabled !== true) {
    return { success: false, error: 'Two-factor authentication is not enabled' }
  }

  // 3. Check for invitation context (Branch B with invitation)
  const pendingId = cookieStore.get('__Host-yunohost_pending')?.value
  let invitationApplied = false

  if (pendingId && /^[0-9a-f-]{36}$/.test(pendingId)) {
    try {
      const pendingSession = await getPendingSession(pendingId)
      if (pendingSession?.invitationId) {
        const invitation = await payload.findByID({
          collection: 'invitations',
          id: pendingSession.invitationId,
          depth: 0,
        })

        if (invitation) {
          const applyResult = await applyInvitationToUser(payload, invitation, userId)
          if (applyResult.success) {
            log.info('Invitation applied successfully')
            invitationApplied = true
          } else {
            log.error({ err: applyResult.error }, 'Failed to apply invitation')
            // Continue with role upgrade even if invitation fails
          }
        }
      }

      // Clean up pending session
      await deletePendingSession(pendingId)
    } catch (error) {
      log.error({ err: error }, 'Invitation handling error')
      // Continue with role upgrade
    }
  }

  // 4. Upgrade role to viewer (unless invitation already set a different role)
  if (!invitationApplied) {
    // better-auth owns the role; Payload ids differ from better-auth ids, so look up by email
    await authCtx.internalAdapter.updateUser(userId, { role: 'viewer' })
    const payloadUsers = await payload.find({
      collection: 'users',
      where: { email: { equals: session.user.email } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    if (payloadUsers.docs[0]) {
      await payload.update({
        collection: 'users',
        id: payloadUsers.docs[0].id,
        data: { role: 'viewer' },
        overrideAccess: true,
      })
    }
  }

  // 5. Remove the temporary credentials account created for twoFactor.enable()
  const accounts = await authCtx.internalAdapter.findAccounts(userId)
  const credAccount = accounts?.find(
    (a: { providerId: string; id: string }) => a.providerId === 'credential',
  )
  if (credAccount) {
    await authCtx.internalAdapter.deleteAccount(credAccount.id)
  }

  // 6. Destroy the temporary better-auth session
  const ctx = authCtx
  await ctx.internalAdapter.deleteSession(session.session.token)

  // 7. Clear all setup-related cookies (including invitation and pending session)
  const sessionCookieName = ctx.authCookies.sessionToken.name

  cookieStore.delete(sessionCookieName)
  cookieStore.set('__Host-yunohost_setup_pw', '', {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  })
  cookieStore.set('__Host-yunohost_2fa_setup', '', {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  })
  cookieStore.set('__Host-yunohost_pending', '', {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  })
  cookieStore.set('__Host-yunohost_invitation', '', {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  })

  return { success: true }
}
