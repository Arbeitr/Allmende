/**
 * Invitation Helpers
 *
 * Shared logic for applying invitations to users.
 * Reused across 3 flows:
 * 1. Email/password registration (accept route)
 * 2. YunoHost Branch A (existing users with 2FA, complete route)
 * 3. YunoHost Branch B (JIT-provisioned users, complete-yunohost-setup)
 */

import type { Payload } from 'payload'
import { Pool } from 'pg'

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

    // 1. Update better-auth user: set role + mark email as verified
    const pool = getPool()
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
        console.error('[InvitationHelper] Failed to add user to brand:', brandError)
        // Don't fail the apply — brand membership is a bonus, not critical
      }
    }

    // 4. Clear PocketID tokens if this was a YunoHost invitation
    const updateData: {
      status: 'accepted'
      acceptedAt: string
      pocketIdUserId?: null
      pocketIdSetupToken?: null
    } = {
      status: 'accepted',
      acceptedAt: new Date().toISOString(),
    }

    // Clear PocketID tokens for data retention
    try {
      const fullInvitation = await payload.findByID({
        collection: 'invitations',
        id: invitation.id,
        depth: 0,
      })
      if (fullInvitation.pocketIdUserId || fullInvitation.pocketIdSetupToken) {
        updateData.pocketIdUserId = null
        updateData.pocketIdSetupToken = null
      }
    } catch {
      // If we can't fetch the full invitation, continue without clearing tokens
    }

    // 5. Mark invitation as accepted
    await payload.update({
      collection: 'invitations',
      id: invitation.id,
      data: updateData,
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
    console.error('[InvitationHelper] Apply invitation error:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}
