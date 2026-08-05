import { getPayload } from 'payload'
import { NextResponse } from 'next/server'
import config from '@payload-config'
import { z } from 'zod'
import { Pool } from 'pg'
import { applyInvitationToUser } from '@/lib/invitation-helpers'
import { findOrCreatePayloadUser } from '@/lib/payload-auth-strategy'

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

    // Block YunoHost invitations — they must be accepted via SSO login
    if (invitation.isYunohostUser) {
      return NextResponse.json(
        {
          error: 'YunoHost invitations must be accepted via SSO login',
          isYunohostUser: true,
        },
        { status: 400 },
      )
    }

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

    // 2. Fetch the better-auth user record (now updated) and find-or-create the Payload user.
    //    Using findOrCreatePayloadUser avoids the race condition where the Payload user
    //    hasn't been synced yet immediately after better-auth registration.
    const baRows = await pool.query<{ id: string; email: string; name: string | null }>(
      'SELECT id, email, name FROM "user" WHERE "email" = $1 LIMIT 1',
      [email],
    )
    if (baRows.rows.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }
    const baUser = { ...baRows.rows[0], role }

    const payloadUser = await findOrCreatePayloadUser(payload, baUser)
    if (!payloadUser) {
      return NextResponse.json({ error: 'Failed to provision user' }, { status: 500 })
    }

    const payloadUserId = String(payloadUser.id)

    // Apply invitation (role assignment, brand membership, mark accepted, activity log)
    const applyResult = await applyInvitationToUser(payload, invitation, payloadUserId)

    if (!applyResult.success) {
      return NextResponse.json({ error: applyResult.error }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[Invitations] Accept error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
