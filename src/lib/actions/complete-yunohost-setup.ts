'use server'

import { auth } from '@/lib/auth'
import { headers, cookies } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'

/**
 * Server Action: Complete YunoHost JIT-provisioned user setup
 *
 * Called after a newly-provisioned YunoHost user has successfully enrolled TOTP.
 * Upgrades the user's role from 'yunohost_setup' to 'viewer', then destroys the
 * temporary better-auth session so the user re-authenticates via the full OIDC
 * + TOTP flow (Branch A).
 *
 * Security: Only succeeds if the current session's role is 'yunohost_setup'.
 * This prevents abuse by regular users.
 */
export async function completeYunohostSetup(): Promise<{ success: boolean; error?: string }> {
  const reqHeaders = await headers()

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

  // 3. Upgrade role to viewer in Payload
  const payload = await getPayload({ config })
  await payload.update({
    collection: 'users',
    id: userId,
    data: { role: 'viewer' },
    overrideAccess: true,
  })

  // 4. Remove the temporary credentials account created for twoFactor.enable()
  const authCtx = await auth.$context
  const accounts = await authCtx.internalAdapter.findAccounts(userId)
  const credAccount = accounts?.find(
    (a: { providerId: string; id: string }) => a.providerId === 'credential',
  )
  if (credAccount) {
    await authCtx.internalAdapter.deleteAccount(credAccount.id)
  }

  // 5. Destroy the temporary better-auth session
  const ctx = await auth.$context
  await ctx.internalAdapter.deleteSession(session.session.token)

  // 6. Clear all setup-related cookies
  const cookieStore = await cookies()
  const sessionCookieName = ctx.authCookies.sessionToken.name

  cookieStore.delete(sessionCookieName)
  cookieStore.delete('__Host-yunohost_setup_pw')
  cookieStore.delete('__Host-yunohost_2fa_setup')

  return { success: true }
}
