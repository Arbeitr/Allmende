import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { isCreatorOrAbove } from '@/lib/access/roles'
import { headers as getHeaders } from 'next/headers'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('publish')

interface RouteParams {
  params: Promise<{ id: string }>
}

// POST /api/v1/templates/[id]/publish - Publish a template
async function handlePOST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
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

    // Get the current template
    const template = await payload.findByID({
      collection: 'templates',
      id,
      user,
      overrideAccess: false,
      disableErrors: true,
    })

    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    // Validate template has required data
    if (!template.canvasData || Object.keys(template.canvasData as object).length === 0) {
      return NextResponse.json(
        { error: 'Cannot publish template without canvas data' },
        { status: 400 },
      )
    }

    // Update status to published
    const updatedTemplate = await payload.update({
      collection: 'templates',
      id,
      data: {
        status: 'published',
      },
      user,
      overrideAccess: false,
    })

    return NextResponse.json(updatedTemplate)
  } catch (error) {
    if ((error as { status?: number })?.status === 403) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    log.error({ err: error }, 'Error publishing template')
    return NextResponse.json({ error: 'Failed to publish template' }, { status: 500 })
  }
}

export const POST = withMetrics('/api/v1/templates/[id]/publish', handlePOST)
