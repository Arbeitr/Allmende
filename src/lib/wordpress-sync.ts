import * as crypto from "crypto"

/**
 * WordPress User Sync Utilities
 *
 * Handles synchronization of user deletion/deactivation between
 * Brand Platform (better-auth/Payload) and WordPress.
 *
 * Supports:
 * - Hard delete: Permanently removes WordPress user, reassigns content
 * - Soft delete: Deactivates user (blocks login, preserves account)
 */

export interface WordPressSyncOptions {
  /** Use soft delete (deactivate) instead of hard delete. Defaults to env WORDPRESS_SSO_SOFT_DELETE */
  softDelete?: boolean
}

export interface WordPressSyncResult {
  success: boolean
  error?: string
  action?: "deleted" | "disabled" | "not_found" | "skipped"
}

/**
 * Generate HMAC-SHA256 signature for WordPress API requests
 */
function generateSignature(email: string, timestamp: number, secret: string): string {
  return crypto.createHmac("sha256", secret).update(`${email}:${timestamp}`).digest("hex")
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
  options: WordPressSyncOptions = {}
): Promise<WordPressSyncResult> {
  const wordpressUrl = process.env.WORDPRESS_URL
  const secret = process.env.WORDPRESS_SSO_SECRET

  // Check if WordPress sync is configured
  if (!wordpressUrl || !secret) {
    console.warn("[WordPress Sync] Not configured (missing WORDPRESS_URL or WORDPRESS_SSO_SECRET)")
    return { success: true, action: "skipped" }
  }

  // Determine soft delete mode from options or env
  const softDelete = options.softDelete ?? process.env.WORDPRESS_SSO_SOFT_DELETE === "true"

  try {
    const timestamp = Date.now()
    const signature = generateSignature(user.email, timestamp, secret)

    const response = await fetch(`${wordpressUrl}/wp-json/brand-platform-sso/v1/delete-user`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-SSO-Signature": signature,
        "X-SSO-Timestamp": timestamp.toString(),
      },
      body: JSON.stringify({
        email: user.email,
        soft_delete: softDelete,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")

      // 404 is acceptable - user may not exist in WordPress
      if (response.status === 404) {
        console.log(`[WordPress Sync] User not found in WordPress: ${user.email}`)
        return { success: true, action: "not_found" }
      }

      console.error(`[WordPress Sync] Failed to delete user ${user.email}: ${response.status} - ${errorText}`)
      return { success: false, error: `HTTP ${response.status}: ${errorText}` }
    }

    const result = await response.json().catch(() => ({}))
    const action = softDelete ? "disabled" : "deleted"

    console.log(`[WordPress Sync] Successfully ${action} WordPress user: ${user.email}`)
    return { success: true, action }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error"
    console.error(`[WordPress Sync] Failed to sync user deletion for ${user.email}:`, error)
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
export async function syncReactivateToWordPress(user: { email: string }): Promise<WordPressSyncResult> {
  const wordpressUrl = process.env.WORDPRESS_URL
  const secret = process.env.WORDPRESS_SSO_SECRET

  if (!wordpressUrl || !secret) {
    return { success: true, action: "skipped" }
  }

  try {
    const timestamp = Date.now()
    const signature = generateSignature(user.email, timestamp, secret)

    const response = await fetch(`${wordpressUrl}/wp-json/brand-platform-sso/v1/reactivate-user`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SSO-Signature": signature,
        "X-SSO-Timestamp": timestamp.toString(),
      },
      body: JSON.stringify({ email: user.email }),
    })

    if (!response.ok && response.status !== 404) {
      const errorText = await response.text().catch(() => "Unknown error")
      console.error(`[WordPress Sync] Failed to reactivate user ${user.email}: ${response.status}`)
      return { success: false, error: errorText }
    }

    console.log(`[WordPress Sync] Reactivated WordPress user: ${user.email}`)
    return { success: true }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error"
    console.error(`[WordPress Sync] Failed to reactivate user ${user.email}:`, error)
    return { success: false, error: errorMessage }
  }
}
