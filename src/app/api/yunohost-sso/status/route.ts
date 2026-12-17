import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { countActivePendingSessions } from '@/lib/yunohost-pending-sessions'
import { checkPocketIdHealth } from '@/lib/pocketid-api'
import { isSuperAdmin } from '@/lib/access/roles'

import { withMetrics } from '@/lib/metrics'
export const dynamic = 'force-dynamic'

/**
 * GET /api/yunohost-sso/status
 *
 * Returns aggregated OIDC SSO status for the admin dashboard.
 * Admin-only endpoint.
 */
async function handleGET() {
  // Feature flag guard
  const rawSettings = await getPlatformSettings()
  const { yunohostSsoEnabled } = resolveSettings(rawSettings)
  if (!yunohostSsoEnabled) {
    return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
  }

  // Verify admin session
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!isSuperAdmin(session.user as { role?: string })) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // 1. Configuration status (boolean only — no secret values exposed)
  const oidcConfig = {
    discoveryUrlConfigured: Boolean(process.env.YUNOHOST_OIDC_DISCOVERY_URL),
    clientIdConfigured: Boolean(process.env.YUNOHOST_OIDC_CLIENT_ID),
    clientSecretConfigured: Boolean(process.env.YUNOHOST_OIDC_CLIENT_SECRET),
  }

  // 2. PocketID API health check
  const pocketIdStatus = await checkPocketIdHealth()

  // 3. Active pending sessions count
  const activePendingSessionsCount = await countActivePendingSessions()

  // 4. Recent audit log events
  const payload = await getPayload({ config })
  const auditLog = await payload.find({
    collection: 'sso-audit-log',
    where: { method: { equals: 'yunohost_oidc' } },
    sort: '-createdAt',
    limit: 20,
  })

  return NextResponse.json({
    config: oidcConfig,
    pocketIdStatus,
    activePendingSessionsCount,
    recentEvents: auditLog.docs,
  })
}

export const GET = withMetrics('/api/yunohost-sso/status', handleGET)
