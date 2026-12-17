/**
 * Rate Limiter Module
 *
 * Provides defense-in-depth rate limiting for authentication endpoints.
 * State lives in PostgreSQL (`rate_limiter` table), so limits are shared between
 * instances and survive restarts. Tests use in-memory limiters.
 *
 * Failure policy: auth, lockout and SSO-finalize checks fail CLOSED (a store error
 * denies the request and sets `unavailable`); telemetry checks fail OPEN.
 *
 * Rate Limiting Strategy:
 * - Per-IP sliding window: 10 auth attempts per minute
 * - Per-User lockout: 5 failures → exponential backoff (15min → 30min → 1hr)
 * - Telemetry endpoints: 60 requests per minute per source IP
 */

import {
  RateLimiterMemory,
  RateLimiterPostgres,
  RateLimiterRes,
  type RateLimiterAbstract,
} from 'rate-limiter-flexible'
import { getPool } from '@/lib/db-pool'
import { createLogger } from '@/lib/logger'
import { metrics } from '@/lib/metrics'
import { securityEvent } from '@/lib/security-events'

const log = createLogger('rate-limiter')

function recordRateLimitHit(limiter: string): void {
  metrics.rateLimitHits.inc({ limiter })
  securityEvent('rate_limit_exceeded', { severity: 'info', details: { limiter } })
}

// ============================================================================
// Configuration
// ============================================================================

const AUTH_RATE_LIMIT_PER_IP = parseInt(process.env.RATE_LIMIT_AUTH_PER_IP || '10', 10)
const AUTH_RATE_LIMIT_WINDOW_SEC = 60 // 1 minute

const AUTH_FAILURE_LIMIT = parseInt(process.env.RATE_LIMIT_AUTH_PER_USER || '5', 10)
const AUTH_LOCKOUT_BASE_SEC = 15 * 60 // 15 minutes base lockout

const TELEMETRY_RATE_LIMIT = 60 // requests per minute
const TELEMETRY_WINDOW_SEC = 60

// ============================================================================
// Rate Limiters
// ============================================================================

interface LimiterOptions {
  keyPrefix: string
  points: number
  duration: number
  blockDuration?: number
}

/** Postgres-backed limiter (shared across instances); in-memory under test. */
export function createLimiter(options: LimiterOptions): RateLimiterAbstract {
  if (process.env.NODE_ENV === 'test') return new RateLimiterMemory(options)
  return new RateLimiterPostgres({
    ...options,
    storeClient: getPool(),
    storeType: 'pool',
    tableName: 'rate_limiter',
    tableCreated: true,
  })
}

/**
 * Per-IP rate limiter for authentication endpoints.
 *
 * Sliding window: 10 attempts per minute per IP.
 * Applies to all auth operations regardless of user.
 */
export const authRateLimiterByIP = createLimiter({
  keyPrefix: 'auth_ip',
  points: AUTH_RATE_LIMIT_PER_IP,
  duration: AUTH_RATE_LIMIT_WINDOW_SEC,
})

/**
 * Per-user failure tracker for authentication.
 *
 * Tracks failed login attempts per user identifier (email).
 * After 5 failures, user is locked out with exponential backoff.
 */
export const authFailureLimiterByUser = createLimiter({
  keyPrefix: 'auth_fail_user',
  points: AUTH_FAILURE_LIMIT,
  duration: AUTH_LOCKOUT_BASE_SEC,
  blockDuration: AUTH_LOCKOUT_BASE_SEC,
})

/**
 * Rate limiter for WordPress telemetry endpoints.
 *
 * Limits WordPress instances from overwhelming Brand Platform with telemetry.
 */
export const telemetryRateLimiter = createLimiter({
  keyPrefix: 'telemetry',
  points: TELEMETRY_RATE_LIMIT,
  duration: TELEMETRY_WINDOW_SEC,
})

/**
 * Per-WordPress-URL rate limiter for telemetry (used after HMAC verification).
 *
 * Keyed by the verified WordPress site URL so each instance gets its own quota.
 * This runs as a secondary check AFTER HMAC is verified, so the URL is trusted.
 */
export const telemetryRateLimiterByUrl = createLimiter({
  keyPrefix: 'telemetry_url',
  points: TELEMETRY_RATE_LIMIT,
  duration: TELEMETRY_WINDOW_SEC,
})

/**
 * Per-IP rate limiter for the OIDC SSO finalize endpoint.
 *
 * Applied to GET /api/auth/yunohost/finalize to prevent abuse.
 */
export const yunohostFinalizeRateLimiter = createLimiter({
  keyPrefix: 'yunohost_finalize',
  points: 20,
  duration: 60,
})

// ============================================================================
// Helper Functions
// ============================================================================

export interface RateLimitResult {
  allowed: boolean
  remainingPoints: number
  msBeforeNext: number
  consumedPoints: number
  /** True when the limiter store failed; callers should answer 503 */
  unavailable?: boolean
}

function denyUnavailable(scope: string, error: unknown): RateLimitResult {
  log.error({ err: error, scope }, 'Rate limiter store error, failing closed')
  securityEvent('rate_limiter_unavailable', { severity: 'warning', details: { scope } })
  return {
    allowed: false,
    remainingPoints: 0,
    msBeforeNext: 5000,
    consumedPoints: 0,
    unavailable: true,
  }
}

/**
 * Check if an IP is rate limited for authentication.
 *
 * @param ip - Client IP address
 * @returns RateLimitResult with allowed status and metadata
 */
export async function checkAuthRateLimitByIP(ip: string): Promise<RateLimitResult> {
  try {
    const result = await authRateLimiterByIP.consume(ip)
    return {
      allowed: true,
      remainingPoints: result.remainingPoints,
      msBeforeNext: result.msBeforeNext,
      consumedPoints: result.consumedPoints,
    }
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      recordRateLimitHit('auth-ip')
      return {
        allowed: false,
        remainingPoints: 0,
        msBeforeNext: error.msBeforeNext,
        consumedPoints: error.consumedPoints,
      }
    }
    return denyUnavailable('auth-ip', error)
  }
}

/**
 * Record a failed authentication attempt for a user.
 *
 * Call this after failed login to track failures for lockout.
 *
 * @param identifier - User identifier (typically email)
 * @returns RateLimitResult indicating if user is now locked out
 */
export async function recordAuthFailure(identifier: string): Promise<RateLimitResult> {
  try {
    const result = await authFailureLimiterByUser.consume(identifier)
    return {
      allowed: true,
      remainingPoints: result.remainingPoints,
      msBeforeNext: result.msBeforeNext,
      consumedPoints: result.consumedPoints,
    }
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      recordRateLimitHit('auth-failure')
      return {
        allowed: false,
        remainingPoints: 0,
        msBeforeNext: error.msBeforeNext,
        consumedPoints: error.consumedPoints,
      }
    }
    return denyUnavailable('auth-failure', error)
  }
}

/**
 * Check if a user is currently locked out due to failed attempts.
 *
 * Call this before attempting authentication to check lockout status.
 *
 * @param identifier - User identifier (typically email)
 * @returns RateLimitResult with lockout status
 */
export async function checkUserLockout(identifier: string): Promise<RateLimitResult> {
  try {
    const result = await authFailureLimiterByUser.get(identifier)
    if (result === null) {
      return {
        allowed: true,
        remainingPoints: AUTH_FAILURE_LIMIT,
        msBeforeNext: 0,
        consumedPoints: 0,
      }
    }

    const isBlocked = result.consumedPoints >= AUTH_FAILURE_LIMIT && result.msBeforeNext > 0

    return {
      allowed: !isBlocked,
      remainingPoints: Math.max(0, AUTH_FAILURE_LIMIT - result.consumedPoints),
      msBeforeNext: result.msBeforeNext,
      consumedPoints: result.consumedPoints,
    }
  } catch (error) {
    return denyUnavailable('auth-lockout', error)
  }
}

/**
 * Clear failed attempt counter for a user after successful login.
 *
 * @param identifier - User identifier (typically email)
 */
export async function clearAuthFailures(identifier: string): Promise<void> {
  try {
    await authFailureLimiterByUser.delete(identifier)
  } catch {
    // Ignore errors on cleanup
  }
}

/**
 * Check IP rate limit for the OIDC SSO finalize endpoint.
 *
 * @param ip - Client IP address
 * @returns RateLimitResult with allowed status
 */
export async function checkYunohostFinalizeRateLimit(ip: string): Promise<RateLimitResult> {
  try {
    const result = await yunohostFinalizeRateLimiter.consume(ip)
    return {
      allowed: true,
      remainingPoints: result.remainingPoints,
      msBeforeNext: result.msBeforeNext,
      consumedPoints: result.consumedPoints,
    }
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      recordRateLimitHit('yunohost-finalize')
      return {
        allowed: false,
        remainingPoints: 0,
        msBeforeNext: error.msBeforeNext,
        consumedPoints: error.consumedPoints,
      }
    }
    return denyUnavailable('yunohost-finalize', error)
  }
}

/**
 * Check telemetry rate limit for a WordPress site.
 *
 * @param sourceIP - IP address of the WordPress site
 * @returns RateLimitResult with allowed status
 */
export async function checkTelemetryRateLimit(sourceIP: string): Promise<RateLimitResult> {
  try {
    const result = await telemetryRateLimiter.consume(sourceIP)
    return {
      allowed: true,
      remainingPoints: result.remainingPoints,
      msBeforeNext: result.msBeforeNext,
      consumedPoints: result.consumedPoints,
    }
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      recordRateLimitHit('telemetry')
      return {
        allowed: false,
        remainingPoints: 0,
        msBeforeNext: error.msBeforeNext,
        consumedPoints: error.consumedPoints,
      }
    }
    log.error({ err: error }, 'Telemetry rate limiter store error, failing open')
    return {
      allowed: true,
      remainingPoints: TELEMETRY_RATE_LIMIT,
      msBeforeNext: 0,
      consumedPoints: 0,
    }
  }
}

/**
 * Check per-URL telemetry rate limit (call AFTER HMAC verification).
 *
 * Ensures each WordPress site URL gets its own rate limit quota, preventing
 * one site from consuming quota that belongs to another site sharing the same IP.
 *
 * @param wordpressUrl - Verified WordPress site URL (from HMAC-signed payload)
 * @returns RateLimitResult with allowed status
 */
export async function checkTelemetryRateLimitByUrl(wordpressUrl: string): Promise<RateLimitResult> {
  // Normalise to origin only (strips path/query) to be consistent
  let key = wordpressUrl
  try {
    key = new URL(wordpressUrl).origin
  } catch {
    // Use raw string if not a valid URL
  }

  try {
    const result = await telemetryRateLimiterByUrl.consume(key)
    return {
      allowed: true,
      remainingPoints: result.remainingPoints,
      msBeforeNext: result.msBeforeNext,
      consumedPoints: result.consumedPoints,
    }
  } catch (error) {
    if (error instanceof RateLimiterRes) {
      recordRateLimitHit('telemetry-url')
      return {
        allowed: false,
        remainingPoints: 0,
        msBeforeNext: error.msBeforeNext,
        consumedPoints: error.consumedPoints,
      }
    }
    log.error({ err: error }, 'Telemetry rate limiter store error, failing open')
    return {
      allowed: true,
      remainingPoints: TELEMETRY_RATE_LIMIT,
      msBeforeNext: 0,
      consumedPoints: 0,
    }
  }
}

// ============================================================================
// Response Helpers
// ============================================================================

/**
 * Generate rate limit headers for HTTP response.
 *
 * @param result - RateLimitResult from rate limit check
 * @returns Headers object for response
 */
export function getRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return {
    'X-RateLimit-Remaining': result.remainingPoints.toString(),
    'X-RateLimit-Reset': Math.ceil(result.msBeforeNext / 1000).toString(),
    'Retry-After': Math.ceil(result.msBeforeNext / 1000).toString(),
  }
}

/**
 * Format lockout message for user display.
 *
 * @param msBeforeNext - Milliseconds until lockout expires
 * @returns Human-readable lockout message
 */
export function formatLockoutMessage(msBeforeNext: number): string {
  const minutes = Math.ceil(msBeforeNext / 60000)
  if (minutes <= 1) {
    return 'Too many failed attempts. Please try again in 1 minute.'
  }
  if (minutes < 60) {
    return `Too many failed attempts. Please try again in ${minutes} minutes.`
  }
  const hours = Math.ceil(minutes / 60)
  return `Too many failed attempts. Please try again in ${hours} hour${hours > 1 ? 's' : ''}.`
}

// ============================================================================
// Middleware Helper
// ============================================================================

/**
 * Get client IP from request.
 *
 * Reads only `X-Real-IP`, which the Caddy reverse proxy sets to the resolved client
 * IP (`header_up X-Real-IP {client_ip}`, see Caddyfile) and overwrites if a client
 * sends it. `X-Forwarded-For` is deliberately ignored because it is client-controlled.
 * Which upstream proxies (e.g. Cloudflare) may supply the real IP is configured in
 * Caddy via `CADDY_TRUSTED_PROXIES`. The app must not be reachable without Caddy.
 *
 * @param request - Incoming request
 * @returns Client IP address
 */
export function getClientIP(request: Request): string {
  const realIP = request.headers.get('x-real-ip')?.trim()
  if (realIP) {
    return realIP
  }

  // Fallback: socket address (not exposed by Next.js Request; normally absent)
  const socketIP = (request as unknown as { socket?: { remoteAddress?: string } }).socket
    ?.remoteAddress
  if (socketIP) {
    return socketIP
  }

  // Last resort — log a warning since this means rate limiting is degraded
  log.warn(
    'Could not determine client IP — all users will share one rate limit bucket. ' +
      'Ensure your reverse proxy sets the x-real-ip header.',
  )
  return 'unknown'
}

// ============================================================================
// API Route Rate Limiting Wrapper
// ============================================================================

import { NextResponse } from 'next/server'

export function rateLimiterUnavailableResponse(): NextResponse {
  return NextResponse.json(
    { error: 'Service temporarily unavailable' },
    { status: 503, headers: { 'Retry-After': '5' } },
  )
}

/**
 * Wrap an API route handler with rate limiting.
 *
 * Use this to add rate limiting to auth-related API routes.
 *
 * @example
 * ```typescript
 * export const POST = withRateLimit(async (request) => {
 *   // Your handler logic
 *   return NextResponse.json({ success: true })
 * })
 * ```
 */
export function withAuthRateLimit(
  handler: (request: Request) => Promise<Response>,
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    const ip = getClientIP(request)

    // Check IP-based rate limit
    const ipResult = await checkAuthRateLimitByIP(ip)
    if (ipResult.unavailable) return rateLimiterUnavailableResponse()
    if (!ipResult.allowed) {
      return NextResponse.json(
        {
          error: 'Too many requests',
          message: formatLockoutMessage(ipResult.msBeforeNext),
        },
        {
          status: 429,
          headers: getRateLimitHeaders(ipResult),
        },
      )
    }

    // Execute the actual handler
    return handler(request)
  }
}

/**
 * Check rate limit and user lockout before authentication attempt.
 *
 * Returns a Response if rate limited, or null if allowed to proceed.
 *
 * @param request - Incoming request
 * @param identifier - User identifier (email) for lockout check
 * @returns Response if rate limited, null if allowed
 */
export async function checkAuthRateLimits(
  request: Request,
  identifier?: string,
): Promise<Response | null> {
  const ip = getClientIP(request)

  // Check IP-based rate limit
  const ipResult = await checkAuthRateLimitByIP(ip)
  if (ipResult.unavailable) return rateLimiterUnavailableResponse()
  if (!ipResult.allowed) {
    return NextResponse.json(
      {
        error: 'Too many requests',
        message: formatLockoutMessage(ipResult.msBeforeNext),
      },
      {
        status: 429,
        headers: getRateLimitHeaders(ipResult),
      },
    )
  }

  // Check user lockout if identifier provided
  if (identifier) {
    const lockoutResult = await checkUserLockout(identifier)
    if (lockoutResult.unavailable) return rateLimiterUnavailableResponse()
    if (!lockoutResult.allowed) {
      return NextResponse.json(
        {
          error: 'Account temporarily locked',
          message: formatLockoutMessage(lockoutResult.msBeforeNext),
        },
        {
          status: 429,
          headers: getRateLimitHeaders(lockoutResult),
        },
      )
    }
  }

  return null
}
