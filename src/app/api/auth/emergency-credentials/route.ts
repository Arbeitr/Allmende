import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import {
  generateEmergencyCredentials,
  formatBackupCodesForDisplay,
  generateBackupCodesDownload,
} from '@/lib/emergency-tokens'
import { syncEmergencyCredentialsToWordPress } from '@/lib/wordpress-sync'
import { checkAuthRateLimits, clearAuthFailures, getClientIP } from '@/lib/rate-limiter'
import { sendEmergencyCredentialsNotificationEmail } from '@/lib/email'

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
export async function POST(request: NextRequest) {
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

    // Get shared secret from environment
    const secret = process.env.WORDPRESS_SSO_SECRET
    if (!secret) {
      console.error('[EmergencyCredentials] WORDPRESS_SSO_SECRET not configured')
      return NextResponse.json({ error: 'Emergency access not configured' }, { status: 500 })
    }

    const { id: userId, email } = session.user
    if (!email) {
      return NextResponse.json({ error: 'User email not found' }, { status: 400 })
    }

    // Generate new emergency credentials
    const credentials = await generateEmergencyCredentials(userId, email, secret)

    // Sync the SAME credentials' hashes to WordPress (this invalidates old credentials)
    await syncEmergencyCredentialsToWordPress({
      email,
      tokenHash: credentials.token.verificationHash,
      tokenExpiresAt: credentials.token.expiresAt,
      backupCodeHashes: credentials.backupCodes.hashes,
      backupCodeSalt: credentials.backupCodes.salt,
    })

    console.log(`[EmergencyCredentials] Generated new credentials for ${email}`)

    // Send notification-only email (codes are NOT included for security)
    sendEmergencyCredentialsNotificationEmail(email).catch((err) =>
      console.error('[EmergencyCredentials] Failed to send notification email:', err),
    )

    // Return credentials to user (shown once, never stored in plain text)
    return NextResponse.json({
      success: true,
      token: credentials.token.token,
      expiresAt: credentials.token.expiresAt,
      backupCodes: credentials.backupCodes.codes,
      backupCodesFormatted: formatBackupCodesForDisplay(credentials.backupCodes.codes),
      backupCodesDownload: generateBackupCodesDownload(credentials.backupCodes.codes, email),
    })
  } catch (error) {
    console.error('[EmergencyCredentials] Error generating credentials:', error)
    return NextResponse.json({ error: 'Failed to generate credentials' }, { status: 500 })
  }
}
