import * as crypto from 'crypto'

import { createLogger, hashIdentifier } from '@/lib/logger'

const log = createLogger('wordpress-sync')

/**
 * WordPress User Sync Utilities
 *
 * Handles synchronization between Brand Platform (better-auth/Payload) and WordPress.
 * All operations are push-only (Brand Platform → WordPress) maintaining zero-trust model.
 *
 * Supports:
 * - Hard delete: Permanently removes WordPress user, reassigns content
 * - Soft delete: Deactivates user (blocks login, preserves account)
 * - Emergency credentials: Sync token hashes and backup code hashes
 * - Session invalidation: Destroy WordPress sessions on password change
 */

export interface WordPressSyncOptions {
  /** Use soft delete (deactivate) instead of hard delete. Defaults to env WORDPRESS_SSO_SOFT_DELETE */
  softDelete?: boolean
}

export interface WordPressSyncResult {
  success: boolean
  error?: string
  action?: 'deleted' | 'disabled' | 'not_found' | 'skipped'
}

/**
 * Generate HMAC-SHA256 signature for WordPress API requests
 */
function generateSignature(email: string, timestamp: number, secret: string): string {
  return crypto.createHmac('sha256', secret).update(`${email}:${timestamp}`).digest('hex')
}

/**
 * Build a WordPress REST URL with the signature as ?sig=&ts= query parameters.
 * LiteSpeed/FastCGI hosts (e.g. Hostinger) strip custom X-SSO-* headers, so the
 * headers are only sent as a fallback for older plugin versions.
 */
function signedUrl(url: string, signature: string, timestamp: number): string {
  const params = new URLSearchParams({ sig: signature, ts: timestamp.toString() })
  return `${url}?${params.toString()}`
}

/**
 * Sync user deletion to WordPress
 *
 * Calls the WordPress REST API to delete or deactivate a user.
 * Uses HMAC-SHA256 signature verification with 5-minute timestamp window.
 *
 * @param user - User object with at least email field
 * @param options - Sync options (softDelete)
 * @returns Result indicating success/failure and action taken
 *
 * @example
 * ```typescript
 * // Hard delete
 * await syncDeleteToWordPress({ email: "user@example.com" })
 *
 * // Soft delete (deactivate)
 * await syncDeleteToWordPress({ email: "user@example.com" }, { softDelete: true })
 * ```
 */
export async function syncDeleteToWordPress(
  user: { email: string; id?: string },
  options: WordPressSyncOptions = {},
): Promise<WordPressSyncResult> {
  const wordpressUrl = process.env.WORDPRESS_URL
  const secret = process.env.WORDPRESS_SSO_SECRET

  // Check if WordPress sync is configured
  if (!wordpressUrl || !secret) {
    log.warn('Not configured (missing WORDPRESS_URL or WORDPRESS_SSO_SECRET)')
    return { success: true, action: 'skipped' }
  }

  // SSRF guard: only allow http/https URLs
  try {
    const parsed = new URL(wordpressUrl)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error()
  } catch {
    log.error('WORDPRESS_URL must be a valid http:// or https:// URL')
    return { success: false, action: 'skipped' }
  }

  // Determine soft delete mode from options or env
  const softDelete = options.softDelete ?? process.env.WORDPRESS_SSO_SOFT_DELETE === 'true'

  try {
    const timestamp = Date.now()
    const signature = generateSignature(user.email, timestamp, secret)

    const response = await fetch(
      signedUrl(`${wordpressUrl}/wp-json/brand-platform-sso/v1/delete-user`, signature, timestamp),
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'X-SSO-Signature': signature,
          'X-SSO-Timestamp': timestamp.toString(),
        },
        body: JSON.stringify({
          email: user.email,
          soft_delete: softDelete,
        }),
      },
    )

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error')

      // 404 is acceptable - user may not exist in WordPress
      if (response.status === 404) {
        log.info({ user: hashIdentifier(user.email) }, 'User not found in WordPress')
        return { success: true, action: 'not_found' }
      }

      log.error(
        { user: hashIdentifier(user.email), status: response.status, errorText },
        'Failed to delete user',
      )
      return { success: false, error: `HTTP ${response.status}: ${errorText}` }
    }

    const result = await response.json().catch(() => ({}))
    const action = softDelete ? 'disabled' : 'deleted'

    log.info({ action, user: hashIdentifier(user.email) }, 'WordPress user removed')
    return { success: true, action }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    log.error({ err: error, user: hashIdentifier(user.email) }, 'Failed to sync user deletion')
    return { success: false, error: errorMessage }
  }
}

/**
 * Sync user reactivation to WordPress
 *
 * Called when a previously deleted user is recreated.
 * Clears the disabled flag in WordPress if it exists.
 *
 * @param user - User object with email
 * @returns Result indicating success/failure
 */
export async function syncReactivateToWordPress(user: {
  email: string
}): Promise<WordPressSyncResult> {
  const wordpressUrl = process.env.WORDPRESS_URL
  const secret = process.env.WORDPRESS_SSO_SECRET

  if (!wordpressUrl || !secret) {
    return { success: true, action: 'skipped' }
  }

  try {
    const timestamp = Date.now()
    const signature = generateSignature(user.email, timestamp, secret)

    const response = await fetch(
      signedUrl(
        `${wordpressUrl}/wp-json/brand-platform-sso/v1/reactivate-user`,
        signature,
        timestamp,
      ),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-SSO-Signature': signature,
          'X-SSO-Timestamp': timestamp.toString(),
        },
        body: JSON.stringify({ email: user.email }),
      },
    )

    if (!response.ok && response.status !== 404) {
      const errorText = await response.text().catch(() => 'Unknown error')
      log.error(
        { user: hashIdentifier(user.email), status: response.status },
        'Failed to reactivate user',
      )
      return { success: false, error: errorText }
    }

    log.info({ user: hashIdentifier(user.email) }, 'Reactivated WordPress user')
    return { success: true }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    log.error({ err: error, user: hashIdentifier(user.email) }, 'Failed to reactivate user')
    return { success: false, error: errorMessage }
  }
}

// ============================================================================
// Emergency Credentials Sync
// ============================================================================

export interface EmergencyCredentialsPayload {
  /** User email address */
  email: string
  /** Array of PBKDF2-hashed backup codes */
  backupCodeHashes: string[]
  /** Salt used for backup code hashing */
  backupCodeSalt: string
}

/**
 * Sync emergency credentials to WordPress
 *
 * Pushes token verification hash and backup code hashes to WordPress.
 * WordPress stores these for offline authentication when Brand Platform is unavailable.
 *
 * SECURITY: Only hashes are transmitted, never actual tokens or codes.
 *
 * @param credentials - Emergency credentials payload
 * @returns Result indicating success/failure
 */
export async function syncEmergencyCredentialsToWordPress(
  credentials: EmergencyCredentialsPayload,
): Promise<WordPressSyncResult> {
  const wordpressUrl = process.env.WORDPRESS_URL
  const secret = process.env.WORDPRESS_SSO_SECRET

  if (!wordpressUrl || !secret) {
    log.warn('Not configured (missing WORDPRESS_URL or WORDPRESS_SSO_SECRET)')
    return { success: true, action: 'skipped' }
  }

  try {
    const timestamp = Date.now()
    const signature = generateSignature(credentials.email, timestamp, secret)

    const response = await fetch(
      signedUrl(
        `${wordpressUrl}/wp-json/brand-platform-sso/v1/emergency-credentials`,
        signature,
        timestamp,
      ),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-SSO-Signature': signature,
          'X-SSO-Timestamp': timestamp.toString(),
        },
        body: JSON.stringify({
          email: credentials.email,
          backup_code_hashes: credentials.backupCodeHashes,
          backup_code_salt: credentials.backupCodeSalt,
        }),
      },
    )

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error')

      if (response.status === 404) {
        log.info(
          { user: hashIdentifier(credentials.email) },
          'User not found in WordPress for emergency credentials',
        )
        return { success: true, action: 'not_found' }
      }

      log.error(
        { user: hashIdentifier(credentials.email), status: response.status, errorText },
        'Failed to sync emergency credentials',
      )
      return { success: false, error: `HTTP ${response.status}: ${errorText}` }
    }

    log.info({ user: hashIdentifier(credentials.email) }, 'Synced emergency credentials')
    return { success: true }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    log.error(
      { err: error, user: hashIdentifier(credentials.email) },
      'Failed to sync emergency credentials',
    )
    return { success: false, error: errorMessage }
  }
}

// ============================================================================
// Session Invalidation Sync
// ============================================================================

/**
 * Sync session invalidation to WordPress
 *
 * Called when a user changes their password to destroy all WordPress sessions.
 * WordPress will call WP_Session_Tokens::destroy_all() for the user.
 *
 * @param email - User email address
 * @returns Result indicating success/failure
 */
export async function syncSessionInvalidationToWordPress(
  email: string,
): Promise<WordPressSyncResult> {
  const wordpressUrl = process.env.WORDPRESS_URL
  const secret = process.env.WORDPRESS_SSO_SECRET

  if (!wordpressUrl || !secret) {
    log.warn('Not configured for session invalidation')
    return { success: true, action: 'skipped' }
  }

  try {
    const timestamp = Date.now()
    const signature = generateSignature(email, timestamp, secret)

    const response = await fetch(
      signedUrl(
        `${wordpressUrl}/wp-json/brand-platform-sso/v1/invalidate-sessions`,
        signature,
        timestamp,
      ),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-SSO-Signature': signature,
          'X-SSO-Timestamp': timestamp.toString(),
        },
        body: JSON.stringify({ email }),
      },
    )

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error')

      if (response.status === 404) {
        log.info({ user: hashIdentifier(email) }, 'User not found for session invalidation')
        return { success: true, action: 'not_found' }
      }

      log.error(
        { user: hashIdentifier(email), status: response.status, errorText },
        'Failed to invalidate sessions for',
      )
      return { success: false, error: `HTTP ${response.status}: ${errorText}` }
    }

    log.info({ user: hashIdentifier(email) }, 'Successfully invalidated WordPress sessions for')
    return { success: true }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    log.error({ err: error, user: hashIdentifier(email) }, 'Failed to invalidate sessions for')
    return { success: false, error: errorMessage }
  }
}

// ============================================================================
// Email Change Sync
// ============================================================================

/**
 * Sync email change to WordPress
 *
 * Called when a user changes their email in Brand Platform.
 * Uses old email for signature verification, then updates WordPress user to new email.
 *
 * @param oldEmail - Current email address (used for signature and user lookup)
 * @param newEmail - New email address to set
 * @returns Result indicating success/failure
 *
 * @example
 * ```typescript
 * await syncEmailChangeToWordPress({
 *   oldEmail: "old@example.com",
 *   newEmail: "new@example.com"
 * })
 * ```
 */
export async function syncEmailChangeToWordPress({
  oldEmail,
  newEmail,
}: {
  oldEmail: string
  newEmail: string
}): Promise<WordPressSyncResult> {
  const wordpressUrl = process.env.WORDPRESS_URL
  const secret = process.env.WORDPRESS_SSO_SECRET

  if (!wordpressUrl || !secret) {
    log.warn('Not configured for email change sync')
    return { success: true, action: 'skipped' }
  }

  try {
    const timestamp = Date.now()
    // Use old email for signature (WordPress will look up user by this email)
    const signature = generateSignature(oldEmail, timestamp, secret)

    const response = await fetch(
      signedUrl(`${wordpressUrl}/wp-json/brand-platform-sso/v1/update-email`, signature, timestamp),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-SSO-Signature': signature,
          'X-SSO-Timestamp': timestamp.toString(),
        },
        body: JSON.stringify({
          email: oldEmail,
          new_email: newEmail,
        }),
      },
    )

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error')

      if (response.status === 404) {
        log.info({ user: hashIdentifier(oldEmail) }, 'User not found for email change')
        return { success: true, action: 'not_found' }
      }

      if (response.status === 409) {
        log.error({ user: hashIdentifier(newEmail) }, 'Email already exists in WordPress')
        return { success: false, error: 'Email already exists in WordPress' }
      }

      log.error(
        { user: hashIdentifier(oldEmail), status: response.status, errorText },
        'Failed to sync email change for',
      )
      return { success: false, error: `HTTP ${response.status}: ${errorText}` }
    }

    log.info(
      { oldUser: hashIdentifier(oldEmail), newUser: hashIdentifier(newEmail) },
      'Successfully synced email change',
    )
    return { success: true }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    log.error({ err: error, user: hashIdentifier(oldEmail) }, 'Failed to sync email change for')
    return { success: false, error: errorMessage }
  }
}
