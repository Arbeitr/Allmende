import { getPayload } from 'payload'
import { NextResponse } from 'next/server'
import config from '@payload-config'
import { z } from 'zod'
import { Pool } from 'pg'
import { applyInvitationToUser } from '@/lib/invitation-helpers'
import { checkAuthRateLimits } from '@/lib/rate-limiter'
import { hashInvitationToken } from '@/lib/invitation-token'
import { findOrCreatePayloadUser } from '@/lib/payload-auth-strategy'
import { generateAndSyncEmergencyCredentials } from '@/lib/auth'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('accept')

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
 * Token-based (no session required, IP rate-limited): the 256-bit token (stored only as a hash) proves the caller is
 * the invited person. The email field is a secondary verification that the
 * user who registered matches the invitation.
 *
 * Side effects:
 * - Atomically claims the invitation (concurrent requests cannot both succeed)
 * - Marks the better-auth user (by id) as emailVerified + sets role
 * - Updates Payload user role
 * - Adds user to invitation's brand members (if brand is set)
 * - Logs invitation_accepted activity
 */
async function handlePOST(request: Request) {
  const limited = await checkAuthRateLimits(request)
  if (limited) return limited

  try {
    const raw = await request.json()
    const parsed = AcceptInvitationSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    }

    const { token, email } = parsed.data
    const tokenHash = hashInvitationToken(token)
    const payload = await getPayload({ config: await config })

    // Find pending invitation by token
    const result = await payload.find({
      collection: 'invitations',
      where: {
        and: [{ tokenHash: { equals: tokenHash } }, { status: { equals: 'pending' } }],
      },
      limit: 1,
      depth: 0,
    })

    // If not found, check if it was already accepted (idempotency)
    if (result.docs.length === 0) {
      const accepted = await payload.find({
        collection: 'invitations',
        where: {
          and: [{ tokenHash: { equals: tokenHash } }, { status: { equals: 'accepted' } }],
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

    // Block SSO invitations — they must be accepted via SSO login
    if (invitation.isYunohostUser) {
      return NextResponse.json(
        {
          error: 'SSO invitations must be accepted via SSO login',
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

    // Bind acceptance to the account that registered with the invited email. Accounts
    // that predate the invitation are never upgraded through this endpoint.
    const pool = getPool()
    const baRows = await pool.query<{
      id: string
      email: string
      name: string | null
      createdAt: Date
    }>('SELECT id, email, name, "createdAt" FROM "user" WHERE "email" = $1 LIMIT 1', [email])
    if (baRows.rows.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }
    const baRow = baRows.rows[0]
    if (new Date(baRow.createdAt) < new Date(invitation.createdAt)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Ensure the Payload user exists (it may not be synced yet right after registration)
    const payloadUser = await findOrCreatePayloadUser(payload, { ...baRow, role })
    if (!payloadUser) {
      return NextResponse.json({ error: 'Failed to provision user' }, { status: 500 })
    }

    // Atomically claims the invitation, then applies role, verification and brand membership
    const applyResult = await applyInvitationToUser(payload, invitation, baRow.id)
    if (!applyResult.success) {
      return NextResponse.json({ error: applyResult.error }, { status: 500 })
    }

    // The invited address counts as verified now, so WordPress emergency access can be provisioned
    await generateAndSyncEmergencyCredentials(baRow.id, baRow.email)

    return NextResponse.json({ success: true })
  } catch (error) {
    log.error({ err: error }, 'Accept error')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const POST = withMetrics('/api/invitations/accept', handlePOST)
