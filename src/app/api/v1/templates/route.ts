import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { isCreatorOrAbove } from '@/lib/access/roles'
import { headers as getHeaders } from 'next/headers'
import { z } from 'zod'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('templates')

const CreateTemplateSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  category: z
    .enum([
      'social-media',
      'print',
      'presentation',
      'email',
      'web-banner',
      'document',
      'signage',
      'other',
    ])
    .optional(),
  formatType: z.string().optional(),
  tags: z.array(z.object({ tag: z.string() })).optional(),
  format: z
    .object({
      width: z.number().positive(),
      height: z.number().positive(),
      preset: z
        .enum([
          'instagram-post',
          'instagram-story',
          'facebook-post',
          'linkedin-post',
          'linkedin-banner',
          'twitter-post',
          'youtube-thumbnail',
          'a4-portrait',
          'a4-landscape',
          'us-letter',
          'business-card',
          'custom',
        ])
        .optional(),
      dpi: z.number().positive().optional(),
    })
    .optional(),
  brandId: z.number().nullable().optional(),
  canvasData: z.record(z.string(), z.unknown()).optional(),
})

// POST /api/v1/templates - Create a new template
async function handlePOST(request: NextRequest) {
  try {
    const payload = await getPayload({ config })
    const requestHeaders = await getHeaders()

    // Get user from Payload auth
    const { user } = await payload.auth({ headers: requestHeaders })

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Check role
    if (!isCreatorOrAbove(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const raw = await request.json()
    const parsed = CreateTemplateSchema.safeParse(raw)

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      )
    }

    const body = parsed.data

    // Create the template
    const template = await payload.create({
      collection: 'templates',
      draft: true,
      data: {
        name: body.name,
        description: body.description,
        category: body.category,
        status: 'draft',
        brand: body.brandId,
        format: body.format,
        subcategory: body.formatType,
        tags: body.tags?.map((tag) => ({ tag: tag.tag })),
        canvasData: body.canvasData || {},
        editableElements: [],
        lockedElements: [],
      },
      user,
      overrideAccess: false,
    })

    return NextResponse.json(template, { status: 201 })
  } catch (error) {
    if ((error as { status?: number })?.status === 403) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    log.error({ err: error }, 'Error creating template')
    return NextResponse.json({ error: 'Failed to create template' }, { status: 500 })
  }
}

export const POST = withMetrics('/api/v1/templates', handlePOST)
