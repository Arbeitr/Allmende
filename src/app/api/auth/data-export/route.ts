import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@/payload.config'

import { createLogger } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('data-export')

/**
 * GDPR Data Export Endpoint
 *
 * Returns all personal data associated with the authenticated user.
 * GDPR Art. 20 — Right to data portability.
 */
async function handleGET() {
  try {
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })

    const { user } = await payload.auth({ headers })
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Gather all user-related data in parallel
    const [userCreations, ssoAuditLogs] = await Promise.all([
      payload.find({
        collection: 'user-creations',
        where: { createdBy: { equals: user.id } },
        limit: 0, // all
        depth: 0,
        user,
        overrideAccess: false,
      }),
      payload.find({
        collection: 'sso-audit-log',
        where: { email: { equals: user.email } },
        limit: 0,
        depth: 0,
        user,
        overrideAccess: false,
      }),
    ])

    const exportData = {
      exportedAt: new Date().toISOString(),
      user: {
        id: user.id,
        email: user.email,
        name: user.name ?? null,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      userCreations: userCreations.docs.map((uc) => ({
        id: uc.id,
        name: uc.name,
        status: uc.status,
        createdAt: uc.createdAt,
        updatedAt: uc.updatedAt,
      })),
      ssoAuditLogs: ssoAuditLogs.docs.map((log) => ({
        id: log.id,
        method: log.method,
        success: log.success,
        ipAddress: log.ipAddress,
        createdAt: log.createdAt,
      })),
    }

    return new Response(JSON.stringify(exportData, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="brand-platform-data-export-${user.id}.json"`,
      },
    })
  } catch (error) {
    log.error({ err: error }, 'Error')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export const GET = withMetrics('/api/auth/data-export', handleGET)
