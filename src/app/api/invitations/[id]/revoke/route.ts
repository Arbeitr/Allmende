import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@payload-config'
import { isSuperAdmin } from '@/lib/access/roles'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('revoke')

/**
 * POST /api/invitations/[id]/revoke — Revoke a pending or failed invitation (admin only)
 *
 * Sets status to 'revoked'. The invitation record is kept for audit purposes.
 * Works for both 'pending' and 'failed' status invitations.
 *
 * Authorization: Admin-only endpoint.
 * Design decision: All admins can revoke any invitation to allow
 * collaborative team management. Alternative (stricter): restrict to
 * invitation creator + super-admin by checking invitation.invitedBy === user.id
 */
async function handlePOST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })

    const { user } = await payload.auth({ headers })
    if (!user || !isSuperAdmin(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { id } = await params
    const invitationId = Number(id)
    if (!Number.isFinite(invitationId)) {
      return NextResponse.json({ error: 'Invalid invitation ID' }, { status: 400 })
    }

    const invitation = await payload.findByID({
      collection: 'invitations',
      id: invitationId,
      depth: 0,
    })

    if (!invitation) {
      return NextResponse.json({ error: 'Invitation not found' }, { status: 404 })
    }

    // Allow revoking pending and failed invitations
    if (invitation.status !== 'pending' && invitation.status !== 'failed') {
      return NextResponse.json(
        { error: `Cannot revoke an invitation with status "${invitation.status}"` },
        { status: 409 },
      )
    }

    await payload.update({
      collection: 'invitations',
      id: invitationId,
      data: { status: 'revoked' },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    log.error({ err: error }, 'Error')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const POST = withMetrics('/api/invitations/[id]/revoke', handlePOST)
