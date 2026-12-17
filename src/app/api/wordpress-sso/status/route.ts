import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import * as crypto from 'crypto'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { assessPhpVersion, type PhpSecurityStatus } from '@/lib/utils/php-security'
import { isSuperAdmin } from '@/lib/access/roles'

import { withMetrics } from '@/lib/metrics'
export const dynamic = 'force-dynamic'

/**
 * GET /api/wordpress-sso/status
 *
 * Returns aggregated WordPress SSO status for the admin dashboard.
 * Admin-only endpoint.
 */
async function handleGET() {
  // Feature flag guard
  const rawSettings = await getPlatformSettings()
  const { wordpressSsoEnabled } = resolveSettings(rawSettings)
  if (!wordpressSsoEnabled) {
    return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
  }

  // Verify admin session
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  if (!isSuperAdmin(session.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const wordpressUrl = process.env.WORDPRESS_URL
  const ssoSecret = process.env.WORDPRESS_SSO_SECRET

  // 1. Connection health check — ping the WP plugin health endpoint
  const connection = await checkWordPressHealth(wordpressUrl, ssoSecret)

  // 2. Configuration (view-only, secret never exposed)
  const ssoConfig = {
    wordpressUrl: wordpressUrl || null,
    ssoSecretConfigured: Boolean(ssoSecret),
    backupCodeCount: parseInt(process.env.WORDPRESS_SSO_BACKUP_CODE_COUNT || '10', 10),
  }

  // 3. User count
  const payload = await getPayload({ config })
  const usersResult = await payload.count({ collection: 'users' })

  // 4. Recent audit log events
  const auditLog = await payload.find({
    collection: 'sso-audit-log',
    sort: '-createdAt',
    limit: 20,
  })

  return NextResponse.json({
    connection,
    config: ssoConfig,
    userCount: usersResult.totalDocs,
    recentEvents: auditLog.docs,
  })
}

/**
 * Check WordPress SSO plugin health via authenticated endpoint
 */
async function checkWordPressHealth(
  wordpressUrl: string | undefined,
  ssoSecret: string | undefined,
): Promise<{
  reachable: boolean
  latencyMs: number | null
  pluginVersion: string | null
  wpVersion: string | null
  phpVersion: string | null
  phpSecurity: PhpSecurityStatus
  ssoUsersCount: number | null
  remainingBackupCodes: number | null
  emergencyAccessEnabled: boolean | null
  telemetryEnabled: boolean | null
  userDeletionEnabled: boolean | null
  softDelete: boolean | null
  error: string | null
}> {
  if (!wordpressUrl || !ssoSecret) {
    return {
      reachable: false,
      latencyMs: null,
      pluginVersion: null,
      wpVersion: null,
      phpVersion: null,
      phpSecurity: 'unknown',
      ssoUsersCount: null,
      remainingBackupCodes: null,
      emergencyAccessEnabled: null,
      telemetryEnabled: null,
      userDeletionEnabled: null,
      softDelete: null,
      error: 'WordPress SSO not configured',
    }
  }

  // SSRF guard: only allow HTTP/HTTPS URLs so a misconfigured env var can't
  // cause this server to send authenticated requests to internal resources.
  try {
    const parsedUrl = new URL(wordpressUrl)
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw new Error('Invalid protocol')
    }
  } catch {
    return {
      reachable: false,
      latencyMs: null,
      pluginVersion: null,
      wpVersion: null,
      phpVersion: null,
      phpSecurity: 'unknown',
      ssoUsersCount: null,
      remainingBackupCodes: null,
      emergencyAccessEnabled: null,
      telemetryEnabled: null,
      userDeletionEnabled: null,
      softDelete: null,
      error: 'WORDPRESS_URL must be a valid http:// or https:// URL',
    }
  }

  const timestamp = Date.now().toString()
  const signature = crypto
    .createHmac('sha256', ssoSecret)
    .update(`health:${timestamp}`)
    .digest('hex')

  const start = performance.now()

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)

    const response = await fetch(
      `${wordpressUrl}/wp-json/brand-platform-sso/v1/health?sig=${signature}&ts=${timestamp}`,
      {
        // Query parameters are never stripped by Varnish/LiteSpeed/FastCGI,
        // unlike custom X- headers which Hostinger's LiteSpeed drops before PHP.
        method: 'POST',
        signal: controller.signal,
      },
    )

    clearTimeout(timeout)
    const latencyMs = Math.round(performance.now() - start)

    if (!response.ok) {
      return {
        reachable: false,
        latencyMs,
        pluginVersion: null,
        wpVersion: null,
        phpVersion: null,
        phpSecurity: 'unknown',
        ssoUsersCount: null,
        remainingBackupCodes: null,
        emergencyAccessEnabled: null,
        telemetryEnabled: null,
        userDeletionEnabled: null,
        softDelete: null,
        error: `HTTP ${response.status}`,
      }
    }

    const data = await response.json()

    return {
      reachable: true,
      latencyMs,
      pluginVersion: data.plugin_version || null,
      wpVersion: data.wp_version || null,
      phpVersion: data.php_version || null,
      phpSecurity: assessPhpVersion(data.php_version),
      ssoUsersCount: data.sso_users_count ?? null,
      remainingBackupCodes: data.remaining_backup_codes ?? null,
      emergencyAccessEnabled: data.emergency_access_enabled ?? null,
      telemetryEnabled: data.telemetry_enabled ?? null,
      userDeletionEnabled: data.user_deletion_enabled ?? null,
      softDelete: data.soft_delete ?? null,
      error: null,
    }
  } catch (err) {
    const latencyMs = Math.round(performance.now() - start)
    return {
      reachable: false,
      latencyMs,
      pluginVersion: null,
      wpVersion: null,
      phpVersion: null,
      phpSecurity: 'unknown',
      ssoUsersCount: null,
      remainingBackupCodes: null,
      emergencyAccessEnabled: null,
      telemetryEnabled: null,
      userDeletionEnabled: null,
      softDelete: null,
      error: err instanceof Error ? err.message : 'Unknown error',
    }
  }
}

export const GET = withMetrics('/api/wordpress-sso/status', handleGET)
