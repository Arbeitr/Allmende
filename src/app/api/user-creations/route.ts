import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@/payload.config'
import { z } from 'zod'
import { RateLimiterMemory } from 'rate-limiter-flexible'

const CreateUserCreationSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  template: z.number({ message: 'Template ID is required' }),
  canvasData: z.record(z.string(), z.unknown()),
  status: z.enum(['draft', 'final', 'exported']).optional(),
})

// Rate limiter for GET endpoint - 30 requests per minute per user
const getUserCreationsLimiter = new RateLimiterMemory({
  keyPrefix: 'user_creations_get',
  points: 30,
  duration: 60,
})

export async function POST(request: Request) {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })

    // Check if user is authenticated
    const { user } = await payload.auth({ headers })
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const raw = await request.json()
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
    console.error('Error creating user creation:', error)
    return NextResponse.json({ error: 'Failed to save' }, { status: 500 })
  }
}

export async function GET(request: Request) {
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
    console.error('Error fetching user creations:', error)
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 })
  }
}
