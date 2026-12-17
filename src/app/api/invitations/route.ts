import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@payload-config'
import { z } from 'zod'
import { sendInvitationEmail, sendYunohostInvitationEmail } from '@/lib/email'
import { checkInvitationRateLimit } from '@/lib/quotas'
import { generateInvitationToken } from '@/lib/invitation-token'
import { createPocketIdUser, generateOneTimeAccessToken } from '@/lib/pocketid-api'
import { isSuperAdmin } from '@/lib/access/roles'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('invitations')

const CreateInvitationSchema = z
  .object({
    email: z.string().email('Valid email required'),
    role: z.enum(['sub-admin', 'creator', 'viewer']).optional().default('viewer'),
    brand: z.number().optional(),
    isYunohostUser: z.boolean().optional().default(false),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
  })
  .refine(
    (data) => {
      // If isYunohostUser is true, firstName and lastName are required
      if (data.isYunohostUser) {
        return !!data.firstName && !!data.lastName
      }
      return true
    },
    {
      message: 'First name and last name are required for SSO users',
    },
  )

/**
 * GET /api/invitations — List invitations (admin only)
 */
async function handleGET(request: Request) {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })

    const { user } = await payload.auth({ headers })
    if (!user || !isSuperAdmin(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || undefined

    const where = status ? { status: { equals: status } } : undefined

    const result = await payload.find({
      collection: 'invitations',
      where,
      sort: '-createdAt',
      limit: 100,
      depth: 1,
      overrideAccess: true,
    })

    return NextResponse.json(result)
  } catch (error) {
    log.error({ err: error }, 'List error')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * POST /api/invitations — Create and send an invitation (admin only)
 */
async function handlePOST(request: Request) {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })

    const { user } = await payload.auth({ headers })
    if (!user || !isSuperAdmin(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const raw = await request.json()
    const parsed = CreateInvitationSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      )
    }

    const { email, role, brand, isYunohostUser, firstName, lastName } = parsed.data

    // Check if user already exists — use the same response as "pending invitation" to
    // avoid leaking whether a given email is registered (user enumeration).
    const existingUser = await payload.find({
      collection: 'users',
      where: { email: { equals: email } },
      limit: 1,
      depth: 0,
    })
    if (existingUser.docs.length > 0) {
      return NextResponse.json({ error: 'Pending invitation already exists' }, { status: 409 })
    }

    // Check for pending invitation
    const existingInvite = await payload.find({
      collection: 'invitations',
      where: {
        and: [
          { email: { equals: email } },
          { status: { equals: 'pending' } },
          { expiresAt: { greater_than: new Date().toISOString() } },
        ],
      },
      limit: 1,
      depth: 0,
    })
    if (existingInvite.docs.length > 0) {
      return NextResponse.json({ error: 'Pending invitation already exists' }, { status: 409 })
    }

    // Check daily invitation rate limit
    try {
      await checkInvitationRateLimit({ payload, user, headers: new Headers() } as never, user.id)
    } catch (quotaError) {
      return NextResponse.json({ error: (quotaError as Error).message }, { status: 429 })
    }

    // For SSO users: create PocketID user + generate one-time token
    let pocketIdUserId: string | undefined
    let pocketIdSetupToken: string | undefined
    let invitationStatus: 'pending' | 'failed' = 'pending'

    if (isYunohostUser && firstName && lastName) {
      const userResult = await createPocketIdUser(email, firstName, lastName)
      if ('userId' in userResult) {
        pocketIdUserId = userResult.userId

        // Generate one-time access token
        const tokenResult = await generateOneTimeAccessToken(userResult.userId)
        if ('token' in tokenResult) {
          pocketIdSetupToken = tokenResult.token
        } else {
          // Token generation failed, but user was created
          log.error({ err: tokenResult.error }, 'PocketID token generation failed')
          invitationStatus = 'failed'

          // Log to activity log
          try {
            await payload.create({
              collection: 'activity-log',
              data: {
                action: 'invitation_failed',
                collection: 'invitations',
                summary: `PocketID token generation failed for ${email}: ${tokenResult.error}`,
                user: user.id,
              },
            })
          } catch {
            // Never fail the parent operation
          }
        }
      } else {
        // User creation failed
        log.error({ err: userResult.error }, 'PocketID user creation failed')
        invitationStatus = 'failed'

        // Log to activity log
        try {
          await payload.create({
            collection: 'activity-log',
            data: {
              action: 'invitation_failed',
              collection: 'invitations',
              summary: `PocketID user creation failed for ${email}: ${userResult.error}`,
              user: user.id,
            },
          })
        } catch {
          // Never fail the parent operation
        }
      }
    }

    // Create invitation (expiry auto-generated in beforeChange hook; only the token hash is stored)
    const { token: inviteToken, tokenHash } = generateInvitationToken()
    const invitation = await payload.create({
      collection: 'invitations',
      data: {
        email,
        role,
        invitedBy: user.id,
        status: invitationStatus,
        tokenHash,
        ...(brand ? { brand } : {}),
        ...(isYunohostUser
          ? {
              isYunohostUser: true,
              firstName,
              lastName,
              pocketIdUserId,
            }
          : {}),
      },
      draft: true,
    })

    // Send invitation email (skip if PocketID setup failed)
    if (invitationStatus === 'pending') {
      const baseUrl = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_SERVER_URL || ''

      try {
        if (isYunohostUser && pocketIdSetupToken) {
          // SSO track: 2-step email with passkey warning
          const pocketIdUrl = process.env.POCKET_ID_URL || ''
          await sendYunohostInvitationEmail(
            email,
            firstName || '',
            pocketIdUrl,
            pocketIdSetupToken,
            baseUrl,
            inviteToken,
            user.name || user.email,
          )
        } else {
          // External track: standard registration email
          const inviteUrl = `${baseUrl}/register?token=${inviteToken}`
          await sendInvitationEmail(email, inviteUrl, user.name || user.email)
        }
      } catch (emailError) {
        log.error({ err: emailError }, 'Failed to send email')
        // Don't fail the creation — invitation exists, email can be resent
      }
    }

    // Activity log (fire-and-forget)
    try {
      await payload.create({
        collection: 'activity-log',
        data: {
          action: 'invitation_sent',
          collection: 'invitations',
          documentId: String(invitation.id),
          user: user.id,
          summary: `Invited ${email} as ${role}`,
        },
      })
    } catch {
      // Never fail the parent operation
    }

    return NextResponse.json({
      id: invitation.id,
      email: invitation.email,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
    })
  } catch (error) {
    log.error({ err: error }, 'Error')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const GET = withMetrics('/api/invitations', handleGET)
export const POST = withMetrics('/api/invitations', handlePOST)
