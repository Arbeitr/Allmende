import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { headers as getHeaders } from 'next/headers'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('assets')

interface RouteParams {
  params: Promise<{ id: string }>
}

// GET /api/brands/[id]/assets - Get all assets for a brand
async function handleGET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params
    const payload = await getPayload({ config })
    const requestHeaders = await getHeaders()

    // Get user from Payload auth
    const { user } = await payload.auth({ headers: requestHeaders })

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch all brand assets in parallel
    const [colorPalettes, typographySpecs, logoSets] = await Promise.all([
      payload.find({
        collection: 'color-palettes',
        where: { brand: { equals: id } },
        depth: 1,
        limit: 100,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'typography-specs',
        where: { brand: { equals: id } },
        depth: 1,
        limit: 100,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'logo-sets',
        where: { brand: { equals: id } },
        depth: 2,
        limit: 100,
        user,
        overrideAccess: false,
      }),
    ])

    return NextResponse.json({
      colorPalettes: colorPalettes.docs,
      typographySpecs: typographySpecs.docs,
      logoSets: logoSets.docs,
    })
  } catch (error) {
    log.error({ err: error }, 'Error fetching brand assets')
    return NextResponse.json({ error: 'Failed to fetch brand assets' }, { status: 500 })
  }
}

export const GET = withMetrics('/api/brands/[id]/assets', handleGET)
