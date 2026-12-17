import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@payload-config'
import { isSubAdminOrAbove } from '@/lib/access/roles'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('list')

/**
 * GET /api/brands/list — List all brands (admin only, used for invite form dropdown)
 */
async function handleGET() {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })

    const { user } = await payload.auth({ headers })
    if (!user || !isSubAdminOrAbove(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const brands = await payload.find({
      collection: 'brands',
      limit: 200,
      depth: 0,
      select: { name: true },
      user,
      overrideAccess: false,
    })

    return NextResponse.json(brands.docs.map((b) => ({ id: b.id, name: b.name })))
  } catch (error) {
    log.error({ err: error }, 'List error')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const GET = withMetrics('/api/brands/list', handleGET)
