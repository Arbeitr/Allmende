import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@payload-config'
import { generateInvitationToken } from '@/lib/invitation-token'
import { createPocketIdUser, generateOneTimeAccessToken } from '@/lib/pocketid-api'
import { sendYunohostInvitationEmail } from '@/lib/email'
import { isSuperAdmin } from '@/lib/access/roles'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('retry')

/**
 * POST /api/invitations/[id]/retry — Retry failed PocketID user creation
 *
 * Admin-only endpoint to retry PocketID API calls for failed invitations.
 * Used when PocketID API is temporarily unavailable or rate-limited.
 */
async function handlePOST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })

    const { user } = await payload.auth({ headers })
    if (!user || !isSuperAdmin(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const params = await context.params
    const invitationId = parseInt(params.id, 10)
    if (isNaN(invitationId)) {
      return NextResponse.json({ error: 'Invalid invitation ID' }, { status: 400 })
    }

    // Fetch invitation
    const invitation = await payload.findByID({
      collection: 'invitations',
      id: invitationId,
      depth: 0,
    })

    // Validate invitation status and type
    if (invitation.status !== 'failed') {
      return NextResponse.json({ error: 'Invitation is not in failed status' }, { status: 400 })
    }

    if (!invitation.isYunohostUser) {
      return NextResponse.json({ error: 'Not an SSO invitation' }, { status: 400 })
    }

    if (!invitation.firstName || !invitation.lastName) {
      return NextResponse.json({ error: 'Missing first name or last name' }, { status: 400 })
    }

    // Check expiry
    if (new Date(invitation.expiresAt) < new Date()) {
      await payload.update({
        collection: 'invitations',
        id: invitationId,
        data: { status: 'expired' },
        overrideAccess: true,
      })
      return NextResponse.json({ error: 'Invitation has expired' }, { status: 410 })
    }

    // Retry PocketID API calls
    const userResult = await createPocketIdUser(
      invitation.email,
      invitation.firstName,
      invitation.lastName,
    )

    if (!('userId' in userResult)) {
      // User creation failed again
      log.error({ err: userResult.error }, 'PocketID user creation failed')

      // Log to activity log
      try {
        await payload.create({
          collection: 'activity-log',
          data: {
            action: 'invitation_retry_failed',
            collection: 'invitations',
            documentId: String(invitationId),
            user: user.id,
            summary: `Retry failed for ${invitation.email}: ${userResult.error}`,
          },
        })
      } catch {
        // Never fail the parent operation
      }

      return NextResponse.json(
        {
          error: 'PocketID user creation failed',
          details: userResult.error,
        },
        { status: 500 },
      )
    }

    const pocketIdUserId = userResult.userId

    // Generate one-time token
    const tokenResult = await generateOneTimeAccessToken(pocketIdUserId)

    if (!('token' in tokenResult)) {
      // Token generation failed
      log.error({ err: tokenResult.error }, 'PocketID token generation failed')

      // Log to activity log
      try {
        await payload.create({
          collection: 'activity-log',
          data: {
            action: 'invitation_retry_failed',
            collection: 'invitations',
            documentId: String(invitationId),
            user: user.id,
            summary: `Token generation failed for ${invitation.email}: ${tokenResult.error}`,
          },
        })
      } catch {
        // Never fail the parent operation
      }

      return NextResponse.json(
        {
          error: 'PocketID token generation failed',
          details: tokenResult.error,
        },
        { status: 500 },
      )
    }

    const pocketIdSetupToken = tokenResult.token

    // The raw invitation token was never stored, so issue a fresh one
    const { token: invitationToken, tokenHash } = generateInvitationToken()

    // Update invitation to pending status with new token hash
    await payload.update({
      collection: 'invitations',
      id: invitationId,
      data: {
        status: 'pending',
        pocketIdUserId,
        tokenHash,
      },
      overrideAccess: true,
    })

    // Send invitation email
    const baseUrl = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_SERVER_URL || ''
    const pocketIdUrl = process.env.POCKET_ID_URL || ''

    try {
      await sendYunohostInvitationEmail(
        invitation.email,
        invitation.firstName,
        pocketIdUrl,
        pocketIdSetupToken,
        baseUrl,
        invitationToken,
        user.name || user.email,
      )
    } catch (emailError) {
      log.error({ err: emailError }, 'Failed to send email')
      // Don't fail the retry — invitation is now pending, email can be resent manually
    }

    // Log success to activity log
    try {
      await payload.create({
        collection: 'activity-log',
        data: {
          action: 'invitation_retry_success',
          collection: 'invitations',
          documentId: String(invitationId),
          user: user.id,
          summary: `Retry successful for ${invitation.email}`,
        },
      })
    } catch {
      // Never fail the parent operation
    }

    return NextResponse.json({
      success: true,
      pocketIdUserId,
    })
  } catch (error) {
    log.error({ err: error }, 'Error')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const POST = withMetrics('/api/invitations/[id]/retry', handlePOST)
