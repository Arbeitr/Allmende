import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { isCreatorOrAbove } from '@/lib/access/roles'
import { headers as getHeaders } from 'next/headers'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('generate-preview')

interface RouteParams {
  params: Promise<{ id: string }>
}

/**
 * POST /api/v1/templates/[id]/generate-preview
 *
 * Server-side preview generation is currently not available due to native module
 * dependencies. Use the template builder to save and auto-generate previews
 * client-side instead.
 *
 * This endpoint is reserved for future implementation with a pure-JS canvas library.
 */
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

    // Fetch the template to verify it exists
    const template = await payload.findByID({
      collection: 'templates',
      id,
      depth: 0,
      user,
      overrideAccess: false,
      disableErrors: true,
    })

    if (!template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 })
    }

    if (!template.canvasData) {
      return NextResponse.json({ error: 'Template has no canvas data' }, { status: 400 })
    }

    // Server-side canvas rendering with fabric/node requires native modules
    // that have compatibility issues. For now, return an informative message.
    return NextResponse.json(
      {
        error: 'Server-side preview generation is not available',
        message:
          'Please use the Template Builder to save templates - previews are generated automatically on save.',
        hint:
          'Open the template in the Template Builder at /template-builder/' + id + ' and save it.',
      },
      { status: 501 }, // Not Implemented
    )
  } catch (error) {
    log.error({ err: error }, 'Error in generate-preview')
    return NextResponse.json(
      {
        error: 'Failed to process request',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    )
  }
}

export const POST = withMetrics('/api/v1/templates/[id]/generate-preview', handlePOST)
