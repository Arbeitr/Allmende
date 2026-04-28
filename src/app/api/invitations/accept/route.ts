import { getPayload } from 'payload'
import { NextResponse } from 'next/server'
import config from '@payload-config'
import { z } from 'zod'
import { Pool } from 'pg'

const AcceptInvitationSchema = z.object({
  token: z.string().length(64, 'Invalid token'),
  email: z.string().email('Invalid email'),
})

let _pool: Pool | null = null
function getPool(): Pool {
  if (!_pool) _pool = new Pool({ connectionString: process.env.DATABASE_URI })
  return _pool
}

/**
 * POST /api/invitations/accept — Accept an invitation after registration.
 *
 * Token-based (no session required): the 256-bit token proves the caller is
 * the invited person. The email field is a secondary verification that the
 * user who registered matches the invitation.
 *
 * Side effects:
 * - Marks better-auth user as emailVerified + sets role
 * - Updates Payload user role
 * - Adds user to invitation's brand members (if brand is set)
 * - Marks invitation as accepted
 * - Logs invitation_accepted activity
 */
export async function POST(request: Request) {
  try {
    const raw = await request.json()
    const parsed = AcceptInvitationSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    }

    const { token, email } = parsed.data
    const payload = await getPayload({ config: await config })

    // Find pending invitation by token
    const result = await payload.find({
      collection: 'invitations',
      where: {
        and: [{ token: { equals: token } }, { status: { equals: 'pending' } }],
      },
      limit: 1,
      depth: 0,
    })

    // If not found, check if it was already accepted (idempotency)
    if (result.docs.length === 0) {
      const accepted = await payload.find({
        collection: 'invitations',
        where: {
          and: [{ token: { equals: token } }, { status: { equals: 'accepted' } }],
        },
        limit: 1,
        depth: 0,
      })
      if (accepted.docs.length > 0 && accepted.docs[0].email === email) {
        return NextResponse.json({ success: true })
      }
      return NextResponse.json({ error: 'Invalid or expired invitation' }, { status: 404 })
    }

    const invitation = result.docs[0]

    // Verify email matches invitation
    if (invitation.email !== email) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Check expiry
    if (new Date(invitation.expiresAt) < new Date()) {
      await payload.update({
        collection: 'invitations',
        id: invitation.id,
        data: { status: 'expired' },
      })
      return NextResponse.json({ error: 'Invitation has expired' }, { status: 410 })
    }

    const role = (invitation.role as string) || 'viewer'

    // 1. Update better-auth user: set role + mark email as verified
    const pool = getPool()
    await pool.query('UPDATE "user" SET "role" = $1, "emailVerified" = true WHERE "email" = $2', [
      role,
      email,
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
        console.error('[Invitations] Failed to add user to brand:', brandError)
        // Don't fail the accept — brand membership is a bonus, not critical
      }
    }

    // 4. Mark invitation as accepted
    await payload.update({
      collection: 'invitations',
      id: invitation.id,
      data: {
        status: 'accepted',
        acceptedAt: new Date().toISOString(),
      },
      overrideAccess: true,
    })

    // 5. Activity log (fire-and-forget)
    try {
      await payload.create({
        collection: 'activity-log',
        data: {
          action: 'invitation_accepted',
          collection: 'invitations',
          documentId: String(invitation.id),
          summary: `Accepted invitation for ${email}`,
        },
      })
    } catch {
      // Never fail the parent operation
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[Invitations] Accept error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
