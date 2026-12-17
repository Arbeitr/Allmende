import { createLogger } from '@/lib/logger'

const log = createLogger('pocketid-api')
/**
 * PocketID API Client
 *
 * Wrapper for PocketID REST API with exponential backoff retry logic.
 * Used for automated user provisioning in the OIDC SSO invitation flow.
 *
 * API Reference: https://docs.pocketid.app/api
 */

/**
 * Exponential backoff retry configuration
 */
const RETRY_CONFIG = {
  maxAttempts: 3,
  baseDelay: 100, // ms
  maxDelay: 400, // ms
}

/**
 * Sleep for the specified duration
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Calculate exponential backoff delay
 */
function getRetryDelay(attempt: number): number {
  const delay = RETRY_CONFIG.baseDelay * Math.pow(2, attempt)
  return Math.min(delay, RETRY_CONFIG.maxDelay)
}

/**
 * Create a new PocketID user account
 *
 * @param email - User's email address
 * @param firstName - User's first name
 * @param lastName - User's last name
 * @returns Object with userId on success, or {success: false, error} on failure
 */
export async function createPocketIdUser(
  email: string,
  firstName: string,
  lastName: string,
): Promise<{ userId: string } | { success: false; error: string }> {
  const pocketIdUrl = process.env.POCKET_ID_URL
  const apiKey = process.env.POCKET_ID_API_KEY

  if (!pocketIdUrl || !apiKey) {
    log.error('Missing POCKET_ID_URL or POCKET_ID_API_KEY environment variables')
    return {
      success: false,
      error: 'PocketID not configured',
    }
  }

  const url = `${pocketIdUrl}/api/users`

  for (let attempt = 0; attempt < RETRY_CONFIG.maxAttempts; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-KEY': apiKey,
        },
        body: JSON.stringify({
          email,
          username: email, // Use email as unique username identifier
          firstName,
          lastName,
          verified: true, // Auto-verify email for invited users
        }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        log.error(
          {
            attempt: attempt + 1,
            maxAttempts: RETRY_CONFIG.maxAttempts,
            status: response.status,
            errorText,
          },
          'User creation failed',
        )

        // Don't retry on client errors (400-499), except rate limit (429)
        if (response.status >= 400 && response.status < 500 && response.status !== 429) {
          return {
            success: false,
            error: `PocketID API error: ${response.status} ${errorText}`,
          }
        }

        // Retry on server errors (500+) or rate limit
        if (attempt < RETRY_CONFIG.maxAttempts - 1) {
          const delay = getRetryDelay(attempt)
          log.info({ delay }, 'Retrying')
          await sleep(delay)
          continue
        }

        return {
          success: false,
          error: `PocketID API error after ${RETRY_CONFIG.maxAttempts} attempts: ${response.status}`,
        }
      }

      const data = await response.json()
      log.info({ pocketIdUserId: data.id }, 'User created successfully')
      return { userId: data.id }
    } catch (error) {
      log.error(
        { err: error, attempt: attempt + 1, maxAttempts: RETRY_CONFIG.maxAttempts },
        'Network error',
      )

      if (attempt < RETRY_CONFIG.maxAttempts - 1) {
        const delay = getRetryDelay(attempt)
        log.info({ delay }, 'Retrying')
        await sleep(delay)
        continue
      }

      return {
        success: false,
        error: `Network error after ${RETRY_CONFIG.maxAttempts} attempts`,
      }
    }
  }

  // Should never reach here, but TypeScript needs it
  return {
    success: false,
    error: 'Unknown error',
  }
}

/**
 * Generate a one-time access token for PocketID login
 *
 * NOTE: This token does NOT trigger passkey enrollment UI.
 * It logs the user in immediately. Passkey setup is a separate step
 * that users must complete manually in PocketID settings.
 *
 * @param userId - PocketID user ID
 * @param ttl - Token TTL in seconds (default: 900 = 15 minutes)
 * @returns Object with token on success, or {success: false, error} on failure
 */
export async function generateOneTimeAccessToken(
  userId: string,
  ttl = 900,
): Promise<{ token: string } | { success: false; error: string }> {
  const pocketIdUrl = process.env.POCKET_ID_URL
  const apiKey = process.env.POCKET_ID_API_KEY

  if (!pocketIdUrl || !apiKey) {
    log.error('Missing POCKET_ID_URL or POCKET_ID_API_KEY environment variables')
    return {
      success: false,
      error: 'PocketID not configured',
    }
  }

  const url = `${pocketIdUrl}/api/users/${userId}/one-time-access-token`

  for (let attempt = 0; attempt < RETRY_CONFIG.maxAttempts; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-KEY': apiKey,
        },
        body: JSON.stringify({ ttl }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        log.error(
          {
            attempt: attempt + 1,
            maxAttempts: RETRY_CONFIG.maxAttempts,
            status: response.status,
            errorText,
          },
          'Token generation failed',
        )

        // Don't retry on client errors (400-499), except rate limit (429)
        if (response.status >= 400 && response.status < 500 && response.status !== 429) {
          return {
            success: false,
            error: `PocketID API error: ${response.status} ${errorText}`,
          }
        }

        // Retry on server errors (500+) or rate limit
        if (attempt < RETRY_CONFIG.maxAttempts - 1) {
          const delay = getRetryDelay(attempt)
          log.info({ delay }, 'Retrying')
          await sleep(delay)
          continue
        }

        return {
          success: false,
          error: `PocketID API error after ${RETRY_CONFIG.maxAttempts} attempts: ${response.status}`,
        }
      }

      const data = await response.json()
      log.info({ userId }, 'One-time token generated for')
      return { token: data.token }
    } catch (error) {
      log.error(
        { err: error, attempt: attempt + 1, maxAttempts: RETRY_CONFIG.maxAttempts },
        'Network error',
      )

      if (attempt < RETRY_CONFIG.maxAttempts - 1) {
        const delay = getRetryDelay(attempt)
        log.info({ delay }, 'Retrying')
        await sleep(delay)
        continue
      }

      return {
        success: false,
        error: `Network error after ${RETRY_CONFIG.maxAttempts} attempts`,
      }
    }
  }

  // Should never reach here, but TypeScript needs it
  return {
    success: false,
    error: 'Unknown error',
  }
}

/**
 * Health check: verify PocketID API connectivity
 *
 * @returns true if PocketID is reachable and configured, false otherwise
 */
export async function checkPocketIdHealth(): Promise<boolean> {
  const pocketIdUrl = process.env.POCKET_ID_URL
  const apiKey = process.env.POCKET_ID_API_KEY

  if (!pocketIdUrl || !apiKey) {
    return false
  }

  try {
    const response = await fetch(`${pocketIdUrl}/api/version/current`, {
      method: 'GET',
      headers: {
        'X-API-KEY': apiKey,
      },
      signal: AbortSignal.timeout(5000), // 5s timeout
    })

    return response.ok
  } catch (error) {
    log.error({ err: error }, 'Health check failed')
    return false
  }
}
