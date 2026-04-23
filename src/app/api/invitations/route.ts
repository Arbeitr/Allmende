import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@payload-config'
import { z } from 'zod'
import { sendInvitationEmail } from '@/lib/email'
import { checkInvitationRateLimit } from '@/lib/quotas'

const CreateInvitationSchema = z.object({
  email: z.string().email('Valid email required'),
  role: z.enum(['creator', 'viewer']).optional().default('viewer'),
  brand: z.number().optional(),
})

/**
 * POST /api/invitations — Create and send an invitation
 */
export async function POST(request: Request) {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })

    const { user } = await payload.auth({ headers })
    if (!user || (user.role !== 'admin' && user.role !== 'creator')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Creators can only invite viewers
    const raw = await request.json()
    const parsed = CreateInvitationSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      )
    }

    const { email, role, brand } = parsed.data

    // Creators cannot invite with creator role
    if (user.role === 'creator' && role === 'creator') {
      return NextResponse.json({ error: 'Creators can only invite viewers' }, { status: 403 })
    }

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

    // Create invitation (token + expiry auto-generated in beforeChange hook)
    const invitation = await payload.create({
      collection: 'invitations',
      data: {
        email,
        role,
        invitedBy: user.id,
        ...(brand ? { brand } : {}),
      },
      draft: true,
    })

    // Send invitation email
    const baseUrl = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_SERVER_URL || ''
    const inviteUrl = `${baseUrl}/register?token=${invitation.token}`

    try {
      await sendInvitationEmail(email, inviteUrl, user.name || user.email)
    } catch (emailError) {
      console.error('[Invitations] Failed to send email:', emailError)
      // Don't fail the creation — invitation exists, email can be resent
    }

    return NextResponse.json({
      id: invitation.id,
      email: invitation.email,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
    })
  } catch (error) {
    console.error('[Invitations] Error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
