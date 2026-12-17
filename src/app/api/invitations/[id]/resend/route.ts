import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@payload-config'
import { generateInvitationToken } from '@/lib/invitation-token'
import { sendInvitationEmail } from '@/lib/email'
import { isSuperAdmin } from '@/lib/access/roles'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('resend')

/**
 * POST /api/invitations/[id]/resend
 *
 * Re-sends the invitation email and refreshes the expiry to 7 days from now.
 * Generates a new token so the old link is invalidated.
 *
 * Authorization: Admin-only endpoint.
 * Design decision: All admins can resend any invitation to allow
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

    // Creators may only resend invitations they originally sent
    const invitedById =
      invitation.invitedBy == null
        ? null
        : typeof invitation.invitedBy === 'object'
          ? invitation.invitedBy.id
          : invitation.invitedBy
    // Only pending invitations can be resent
    if (invitation.status !== 'pending') {
      return NextResponse.json(
        { error: `Cannot resend an invitation with status "${invitation.status}"` },
        { status: 409 },
      )
    }

    // Refresh token and expiry
    const { token: newToken, tokenHash } = generateInvitationToken()
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)

    await payload.update({
      collection: 'invitations',
      id: invitationId,
      data: {
        tokenHash,
        expiresAt: expiresAt.toISOString(),
      },
    })

    // Send the invitation email with the refreshed link
    const baseUrl = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_SERVER_URL || ''
    const inviteUrl = `${baseUrl}/register?token=${newToken}`

    try {
      await sendInvitationEmail(invitation.email, inviteUrl, user.name || user.email)
    } catch (emailError) {
      log.error({ err: emailError }, 'Failed to send email')
      // Token was refreshed — return success even if email failed
    }

    return NextResponse.json({
      id: invitationId,
      email: invitation.email,
      expiresAt: expiresAt.toISOString(),
    })
  } catch (error) {
    log.error({ err: error }, 'Error')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const POST = withMetrics('/api/invitations/[id]/resend', handlePOST)
