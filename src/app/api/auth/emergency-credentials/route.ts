import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import {
  generateBackupCodes,
  formatBackupCodesForDisplay,
  generateBackupCodesDownload,
} from '@/lib/emergency-tokens'
import { syncEmergencyCredentialsToWordPress } from '@/lib/wordpress-sync'
import { checkAuthRateLimits, clearAuthFailures, getClientIP } from '@/lib/rate-limiter'
import { sendEmergencyCredentialsNotificationEmail } from '@/lib/email'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'

import { createLogger, hashIdentifier } from '@/lib/logger'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('emergency-credentials')

/**
 * Emergency Credentials API Endpoint
 *
 * Generates new emergency access credentials (token + backup codes) for WordPress offline access.
 * This endpoint is called from the emergency access settings page when users explicitly
 * request new credentials.
 *
 * Security:
 * - Requires authenticated session (better-auth)
 * - Rate limited to prevent abuse
 * - Old credentials are invalidated when new ones are generated
 * - Credentials are shown to user once and never stored in plain text
 *
 * Response:
 * - token: 30-day JWT for emergency WordPress login
 * - expiresAt: Token expiry timestamp
 * - backupCodes: 10 one-time use codes
 * - backupCodesFormatted: Formatted codes for display
 * - backupCodesDownload: Text content for download file
 */
async function handlePOST(request: NextRequest) {
  // Feature flag guard
  const rawSettings = await getPlatformSettings()
  const { wordpressSsoEnabled } = resolveSettings(rawSettings)
  if (!wordpressSsoEnabled) {
    return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
  }

  // Rate limiting
  const rateLimitResponse = await checkAuthRateLimits(request)
  if (rateLimitResponse) {
    return rateLimitResponse
  }

  try {
    // Verify better-auth session
    const session = await auth.api.getSession({
      headers: await headers(),
    })

    if (!session?.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    // Clear any rate limit failures for this user
    await clearAuthFailures(getClientIP(request))

    const { email } = session.user
    if (!email) {
      return NextResponse.json({ error: 'User email not found' }, { status: 400 })
    }

    // Generate new backup codes
    const backupCodes = generateBackupCodes()

    // Sync hashes to WordPress (this invalidates old backup codes)
    await syncEmergencyCredentialsToWordPress({
      email,
      backupCodeHashes: backupCodes.hashes,
      backupCodeSalt: backupCodes.salt,
    })

    log.info(
      { event: 'emergency_credentials.generated', user: hashIdentifier(email) },
      'Generated new emergency credentials',
    )

    // Send notification-only email (codes are NOT included for security)
    sendEmergencyCredentialsNotificationEmail(email).catch((err) =>
      log.error({ err }, 'Failed to send notification email'),
    )

    // Return credentials to user (shown once, never stored in plain text)
    return NextResponse.json({
      success: true,
      backupCodes: backupCodes.codes,
      backupCodesFormatted: formatBackupCodesForDisplay(backupCodes.codes),
      backupCodesDownload: generateBackupCodesDownload(backupCodes.codes, email),
    })
  } catch (error) {
    log.error({ err: error }, 'Error generating credentials')
    return NextResponse.json({ error: 'Failed to generate credentials' }, { status: 500 })
  }
}

export const POST = withMetrics('/api/auth/emergency-credentials', handlePOST)
