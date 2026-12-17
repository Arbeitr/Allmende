import { getPayload } from 'payload'
import { NextResponse } from 'next/server'
import config from '@payload-config'
import { checkAuthRateLimits } from '@/lib/rate-limiter'
import { hashInvitationToken } from '@/lib/invitation-token'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('validate')

/**
 * GET /api/invitations/validate?token=xxx — Validate an invitation token
 *
 * Used by the registration page to pre-fill email and check token validity.
 */
async function handleGET(request: Request) {
  const limited = await checkAuthRateLimits(request)
  if (limited) return limited

  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')

    if (!token || token.length !== 64) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 400 })
    }

    const payload = await getPayload({ config: await config })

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
      return NextResponse.json({ error: 'Invalid or expired invitation' }, { status: 404 })
    }

    const invitation = result.docs[0]

    // Check expiry
    if (new Date(invitation.expiresAt) < new Date()) {
      // Mark as expired
      await payload.update({
        collection: 'invitations',
        id: invitation.id,
        data: { status: 'expired' },
      })
      return NextResponse.json({ error: 'Invitation has expired' }, { status: 410 })
    }

    return NextResponse.json({
      email: invitation.email,
      role: invitation.role,
      brand: invitation.brand,
      isYunohostUser: invitation.isYunohostUser || false,
      firstName: invitation.firstName || undefined,
      lastName: invitation.lastName || undefined,
    })
  } catch (error) {
    log.error({ err: error }, 'Validate error')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const GET = withMetrics('/api/invitations/validate', handleGET)
