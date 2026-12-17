import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@/payload.config'
import { z } from 'zod'
import { createLimiter } from '@/lib/rate-limiter'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('user-creations')

const CreateUserCreationSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  template: z.number({ message: 'Template ID is required' }),
  canvasData: z.record(z.string(), z.unknown()),
  status: z.enum(['draft', 'final', 'exported']).optional(),
})

// Rate limiter for GET endpoint - 30 requests per minute per user
const getUserCreationsLimiter = createLimiter({
  keyPrefix: 'user_creations_get',
  points: 30,
  duration: 60,
})

// 30 creations saved per minute per user
const postUserCreationsLimiter = createLimiter({
  keyPrefix: 'user_creations_post',
  points: 30,
  duration: 60,
})

const MAX_BODY_BYTES = 5 * 1024 * 1024
const MAX_CREATIONS_PER_USER = Number(process.env.USER_CREATIONS_MAX_PER_USER) || 500

async function handlePOST(request: Request) {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })

    // Check if user is authenticated
    const { user } = await payload.auth({ headers })
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    try {
      await postUserCreationsLimiter.consume(user.id)
    } catch {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 },
      )
    }

    const declaredLength = Number(request.headers.get('content-length'))
    if (declaredLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'Request body too large' }, { status: 413 })
    }
    const text = await request.text()
    if (Buffer.byteLength(text) > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'Request body too large' }, { status: 413 })
    }

    let raw: unknown
    try {
      raw = JSON.parse(text)
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }
    const parsed = CreateUserCreationSchema.safeParse(raw)

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      )
    }

    const body = parsed.data

    // Reject templates the user cannot read (e.g. private brands)
    try {
      await payload.findByID({
        collection: 'templates',
        id: body.template,
        user,
        overrideAccess: false,
        depth: 0,
      })
    } catch (error) {
      if ((error as { status?: number })?.status === 404) {
        return NextResponse.json({ error: 'Template not found' }, { status: 404 })
      }
      throw error
    }

    const { totalDocs } = await payload.count({
      collection: 'user-creations',
      where: { createdBy: { equals: user.id } },
      depth: 0,
    })
    if (totalDocs >= MAX_CREATIONS_PER_USER) {
      return NextResponse.json(
        {
          error: `Creation limit reached (${MAX_CREATIONS_PER_USER}). Delete old creations first.`,
        },
        { status: 403 },
      )
    }

    // Create user creation
    const creation = await payload.create({
      collection: 'user-creations',
      data: {
        name: body.name,
        template: body.template,
        canvasData: body.canvasData,
        status: body.status || 'draft',
        createdBy: user.id,
      },
      user,
      overrideAccess: false,
      depth: 0,
    })

    return NextResponse.json({ doc: creation })
  } catch (error) {
    log.error({ err: error }, 'Error creating user creation')
    return NextResponse.json({ error: 'Failed to save' }, { status: 500 })
  }
}

async function handleGET(request: Request) {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })

    // Check if user is authenticated
    const { user } = await payload.auth({ headers })
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Rate limit to prevent abuse
    try {
      await getUserCreationsLimiter.consume(user.id)
    } catch {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 },
      )
    }

    // Get user's creations
    const creations = await payload.find({
      collection: 'user-creations',
      where: {
        createdBy: { equals: user.id },
      },
      sort: '-createdAt',
      depth: 1,
      user,
      overrideAccess: false,
    })

    return NextResponse.json(creations)
  } catch (error) {
    log.error({ err: error }, 'Error fetching user creations')
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 })
  }
}

export const POST = withMetrics('/api/user-creations', handlePOST)
export const GET = withMetrics('/api/user-creations', handleGET)
