'use server'

import { auth } from '@/lib/auth'
import { headers, cookies } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getPendingSession, deletePendingSession } from '@/lib/yunohost-pending-sessions'
import { applyInvitationToUser } from '@/lib/invitation-helpers'

/**
 * Server Action: Complete YunoHost JIT-provisioned user setup
 *
 * Called after a newly-provisioned YunoHost user has successfully enrolled TOTP.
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
            console.log('[YunoHost Setup] Invitation applied successfully')
            invitationApplied = true
          } else {
            console.error('[YunoHost Setup] Failed to apply invitation:', applyResult.error)
            // Continue with role upgrade even if invitation fails
          }
        }
      }

      // Clean up pending session
      await deletePendingSession(pendingId)
    } catch (error) {
      console.error('[YunoHost Setup] Invitation handling error:', error)
      // Continue with role upgrade
    }
  }

  // 4. Upgrade role to viewer (unless invitation already set a different role)
  if (!invitationApplied) {
    await payload.update({
      collection: 'users',
      id: userId,
      data: { role: 'viewer' },
      overrideAccess: true,
    })
  }

  // 5. Remove the temporary credentials account created for twoFactor.enable()
  const authCtx = await auth.$context
  const accounts = await authCtx.internalAdapter.findAccounts(userId)
  const credAccount = accounts?.find(
    (a: { providerId: string; id: string }) => a.providerId === 'credential',
  )
  if (credAccount) {
    await authCtx.internalAdapter.deleteAccount(credAccount.id)
  }

  // 6. Destroy the temporary better-auth session
  const ctx = await auth.$context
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
