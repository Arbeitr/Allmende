/**
 * Invitation Helpers
 *
 * Shared logic for applying invitations to users.
 * Reused across 3 flows:
 * 1. Email/password registration (accept route)
 * 2. OIDC SSO Branch A (existing users with 2FA, complete route)
 * 3. OIDC SSO Branch B (JIT-provisioned users, complete-yunohost-setup)
 */

import type { Payload } from 'payload'
import { Pool } from 'pg'

import { createLogger } from '@/lib/logger'

const log = createLogger('invitation-helpers')

let _pool: Pool | null = null
function getPool(): Pool {
  if (!_pool) _pool = new Pool({ connectionString: process.env.DATABASE_URI })
  return _pool
}

/**
 * Apply invitation to a user: role assignment, brand membership, mark accepted
 *
 * @param payload - Payload CMS instance
 * @param invitation - Invitation record (must be pending and not expired)
 * @param userId - User ID (string for better-auth, will be converted to number for Payload)
 * @returns Object with success status and optional error message
 */
export async function applyInvitationToUser(
  payload: Payload,
  invitation: {
    id: number | string
    email: string
    role?: string | null
    brand?: number | { id: number } | null
    status?: string
    expiresAt: string | Date
  },
  userId: string,
): Promise<{ success: boolean; error?: string }> {
  let claimedInvitation = false
  try {
    // Validate invitation status
    if (invitation.status !== 'pending') {
      return { success: false, error: 'Invitation is not pending' }
    }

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

    const role = invitation.role || 'viewer'
    const email = invitation.email
    const pool = getPool()

    // 0. Atomically claim the invitation so concurrent requests cannot both apply it
    const claimed = await pool.query(
      `UPDATE "invitations" SET "status" = 'accepted', "accepted_at" = now(), "accepted_by" = $2
       WHERE "id" = $1 AND "email" = $3 AND "status" = 'pending' AND "expires_at" > now()
       RETURNING "id"`,
      [invitation.id, userId, email],
    )
    if (claimed.rowCount === 0) {
      return { success: false, error: 'Invitation is not pending' }
    }
    claimedInvitation = true

    // 1. Update better-auth user: set role + mark email as verified
    await pool.query('UPDATE "user" SET "role" = $1, "emailVerified" = true WHERE "id" = $2', [
      role,
      userId,
    ])

    // 2. Find Payload user and update role
    const payloadUsers = await payload.find({
      collection: 'users',
      where: { email: { equals: email } },
      limit: 1,
      depth: 0,
    })

    let payloadUserId: number | null = null
    if (payloadUsers.docs.length > 0) {
      payloadUserId = payloadUsers.docs[0].id
      await payload.update({
        collection: 'users',
        id: payloadUserId,
        data: { role: role as 'creator' | 'viewer' },
        overrideAccess: true,
      })
    }

    // 3. Brand membership if invitation has a brand set
    const brandId =
      invitation.brand != null
        ? typeof invitation.brand === 'object'
          ? (invitation.brand as { id: number }).id
          : (invitation.brand as number)
        : null

    if (brandId && payloadUserId) {
      try {
        const brand = await payload.findByID({
          collection: 'brands',
          id: brandId,
          depth: 0,
        })
        const currentMembers = (brand.members as (number | { id: number })[]) || []
        const memberIds = currentMembers.map((m) => (typeof m === 'object' ? m.id : m))
        if (!memberIds.includes(payloadUserId)) {
          await payload.update({
            collection: 'brands',
            id: brandId,
            data: { members: [...memberIds, payloadUserId] },
            overrideAccess: true,
          })
        }
      } catch (brandError) {
        log.error({ err: brandError }, 'Failed to add user to brand')
        // Don't fail the apply — brand membership is a bonus, not critical
      }
    }

    // 4. Clear the PocketID user reference for data retention (status was set by the claim)
    await payload.update({
      collection: 'invitations',
      id: invitation.id,
      data: { pocketIdUserId: null },
      overrideAccess: true,
    })

    // 6. Activity log (fire-and-forget)
    try {
      await payload.create({
        collection: 'activity-log',
        data: {
          action: 'invitation_accepted',
          collection: 'invitations',
          documentId: String(invitation.id),
          summary: `Accepted invitation for ${email} (role: ${role})`,
        },
      })
    } catch {
      // Never fail the parent operation
    }

    return { success: true }
  } catch (error) {
    log.error({ err: error }, 'Apply invitation error')
    if (claimedInvitation) {
      // Release the claim so the invitee can retry
      await getPool()
        .query(
          `UPDATE "invitations" SET "status" = 'pending', "accepted_at" = NULL, "accepted_by" = NULL WHERE "id" = $1`,
          [invitation.id],
        )
        .catch(() => undefined)
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
