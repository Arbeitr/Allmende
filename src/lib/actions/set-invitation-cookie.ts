/**
 * Server Action: Set invitation cookie for OIDC SSO flow
 *
 * Called from login page when user clicks invitation link with ?invitation=TOKEN
 * Sets a secure cookie that will be validated during OIDC finalize.
 */
'use server'

import { cookies, headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { hashInvitationToken } from '@/lib/invitation-token'
import { checkAuthRateLimits } from '@/lib/rate-limiter'

import { createLogger } from '@/lib/logger'

const log = createLogger('set-invitation-cookie')

export async function setInvitationCookie(
  token: string,
): Promise<{ success: boolean; error?: string }> {
  if (!token || token.length !== 64) {
    return { success: false, error: 'Invalid token' }
  }

  const limited = await checkAuthRateLimits(
    new Request('http://localhost', { headers: await headers() }),
  )
  if (limited) return { success: false, error: 'Too many requests' }

  // Validate token exists and is pending
  const payload = await getPayload({ config })
  try {
    const result = await payload.find({
      collection: 'invitations',
      where: {
        and: [
          { tokenHash: { equals: hashInvitationToken(token) } },
          { status: { equals: 'pending' } },
        ],
      },
      limit: 1,
      depth: 0,
    })

    if (result.docs.length === 0) {
      return { success: false, error: 'Invitation not found or not pending' }
    }

    const invitation = result.docs[0]

    // Check expiry
    if (new Date(invitation.expiresAt) < new Date()) {
      await payload.update({
        collection: 'invitations',
        id: invitation.id,
        data: { status: 'expired' },
        overrideAccess: true,
      })
      return { success: false, error: 'Invitation has expired' }
    }

    // Check if this is an SSO invitation
    if (!invitation.isYunohostUser) {
      return { success: false, error: 'Not an SSO invitation' }
    }

    // Set cookie (2-minute TTL for OIDC round-trip)
    const cookieStore = await cookies()
    cookieStore.set('__Host-yunohost_invitation', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 2 * 60, // 2 minutes
    })

    return { success: true }
  } catch (error) {
    log.error({ err: error }, 'Error')
    return { success: false, error: 'Internal error' }
  }
}
