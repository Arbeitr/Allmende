/**
 * WordPress Telemetry Endpoint
 *
 * Receives advisory telemetry from WordPress about emergency login events.
 *
 * ZERO-TRUST MODEL:
 * - This data is UNTRUSTED - it comes from WordPress which we don't fully trust
 * - Data is logged for audit purposes only
 * - Admin alerts are sent for suspicious activity
 * - NO AUTH STATE IS EVER MODIFIED based on this data
 * - Rate limited to prevent abuse
 *
 * SECURITY:
 * - HMAC signature verification proves data came from our WordPress instance
 * - But we can't guarantee WordPress itself wasn't compromised
 * - Therefore: log, alert, but never trust for auth decisions
 */

import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import * as crypto from 'crypto'
import {
  checkTelemetryRateLimit,
  checkTelemetryRateLimitByUrl,
  getClientIP,
  getRateLimitHeaders,
} from '@/lib/rate-limiter'
import { generateAndSyncEmergencyCredentials } from '@/lib/auth'
import { sendAdminAlertEmail } from '@/lib/email'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

// Types for telemetry events
interface EmergencyLoginEvent {
  user_id?: number
  email: string
  method: 'emergency_token' | 'backup_code'
  success: boolean
  ip_address: string
  user_agent: string
  failure_reason?: string
  timestamp: number
}

interface TelemetryPayload {
  events: EmergencyLoginEvent[]
  wordpress_url: string
}

// Threshold for triggering token rotation
const FAILED_ATTEMPTS_THRESHOLD = 3

/**
 * POST /api/wordpress-telemetry
 *
 * Receives emergency login telemetry from WordPress.
 * UNTRUSTED: Logged and analyzed, but never used to modify auth state.
 */
export async function POST(request: Request) {
  const ip = getClientIP(request)

  // Rate limit telemetry submissions
  const rateLimitResult = await checkTelemetryRateLimit(ip)
  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      {
        status: 429,
        headers: getRateLimitHeaders(rateLimitResult),
      },
    )
  }

  // Verify HMAC signature
  const signature = request.headers.get('X-SSO-Signature')
  const timestamp = request.headers.get('X-SSO-Timestamp')

  if (!signature || !timestamp) {
    return NextResponse.json({ error: 'Missing authentication headers' }, { status: 401 })
  }

  // Check timestamp (5 minute window)
  const timestampMs = parseInt(timestamp, 10)
  const now = Date.now()
  if (Math.abs(now - timestampMs) > 5 * 60 * 1000) {
    return NextResponse.json({ error: 'Timestamp out of range' }, { status: 401 })
  }

  let payload: TelemetryPayload
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 })
  }

  // Verify signature
  const secret = process.env.WORDPRESS_SSO_SECRET
  if (!secret) {
    console.error('[Telemetry] WORDPRESS_SSO_SECRET not configured')
    return NextResponse.json({ error: 'SSO not configured' }, { status: 500 })
  }

  // Signature is computed over wordpress_url:timestamp
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${payload.wordpress_url}:${timestamp}`)
    .digest('hex')

  if (
    !crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expectedSignature, 'hex'))
  ) {
    console.warn(`[Telemetry] Invalid signature from IP ${ip}`)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  // Secondary rate limit keyed by verified WordPress URL — each site gets its own quota.
  const urlRateLimitResult = await checkTelemetryRateLimitByUrl(payload.wordpress_url)
  if (!urlRateLimitResult.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded' },
      {
        status: 429,
        headers: getRateLimitHeaders(urlRateLimitResult),
      },
    )
  }

  // Validate WordPress URL matches configured URL
  const configuredWordPressUrl = process.env.WORDPRESS_URL
  if (configuredWordPressUrl) {
    try {
      const payloadUrl = new URL(payload.wordpress_url)
      const configuredUrl = new URL(configuredWordPressUrl)
      if (payloadUrl.origin !== configuredUrl.origin) {
        console.warn(
          `[Telemetry] URL mismatch: ${payload.wordpress_url} vs ${configuredWordPressUrl}`,
        )
        return NextResponse.json({ error: 'WordPress URL mismatch' }, { status: 403 })
      }
    } catch {
      return NextResponse.json({ error: 'Invalid WordPress URL' }, { status: 400 })
    }
  }

  // Process events (ADVISORY ONLY - never modify auth state)
  const results = await processEvents(payload.events, ip)

  return NextResponse.json({
    success: true,
    processed: results.processed,
    alerts_sent: results.alertsSent,
    tokens_rotated: results.tokensRotated,
  })
}

/**
 * Process telemetry events
 *
 * IMPORTANT: This function ONLY:
 * - Logs events for audit
 * - Sends admin alerts for suspicious activity
 * - Triggers proactive token rotation (which is a one-way push TO WordPress)
 *
 * It NEVER modifies user auth state based on telemetry.
 */
async function processEvents(
  events: EmergencyLoginEvent[],
  sourceIP: string,
): Promise<{ processed: number; alertsSent: number; tokensRotated: number }> {
  let alertsSent = 0
  let tokensRotated = 0

  const payloadCms = await getPayload({ config })

  // Persist events to SsoAuditLog collection
  for (const event of events) {
    try {
      await payloadCms.create({
        collection: 'sso-audit-log',
        data: {
          email: event.email,
          method: event.method,
          success: event.success,
          ipAddress: event.ip_address,
          userAgent: event.user_agent,
          failureReason: event.failure_reason || undefined,
          wordpressTimestamp: event.timestamp,
          alertsSent: false,
        },
      })
    } catch (err) {
      console.error(`[Telemetry] Failed to persist audit log for ${event.email}:`, err)
    }
  }

  // Group events by email to detect patterns
  const eventsByEmail = new Map<string, EmergencyLoginEvent[]>()

  for (const event of events) {
    const existing = eventsByEmail.get(event.email) || []
    existing.push(event)
    eventsByEmail.set(event.email, existing)

    // Log each event
    console.log(
      `[Telemetry] Emergency ${event.method} ${event.success ? 'SUCCESS' : 'FAILURE'} ` +
        `for ${event.email} from ${event.ip_address} at ${new Date(event.timestamp).toISOString()}`,
    )

    if (!event.success && event.failure_reason) {
      console.log(`[Telemetry] Failure reason: ${event.failure_reason}`)
    }
  }

  // Analyze patterns and take advisory actions
  for (const [email, userEvents] of eventsByEmail) {
    const failedAttempts = userEvents.filter((e) => !e.success).length
    const successfulAttempts = userEvents.filter((e) => e.success).length

    // Alert on any successful emergency login (unusual activity)
    if (successfulAttempts > 0) {
      await sendAdminAlert({
        type: 'emergency_login',
        email,
        message: `User ${email} logged in via emergency access (${successfulAttempts} successful attempt(s))`,
        events: userEvents.filter((e) => e.success),
        sourceIP,
      })
      alertsSent++
    }

    // Proactively rotate token if multiple failures detected
    if (failedAttempts >= FAILED_ATTEMPTS_THRESHOLD) {
      console.warn(
        `[Telemetry] ${failedAttempts} failed emergency login attempts for ${email} - rotating token`,
      )

      await sendAdminAlert({
        type: 'suspicious_activity',
        email,
        message: `Suspicious activity detected: ${failedAttempts} failed emergency login attempts for ${email}`,
        events: userEvents.filter((e) => !e.success),
        sourceIP,
      })
      alertsSent++

      // Proactively rotate emergency credentials
      // This is safe because it's a one-way push to WordPress
      const rotated = await rotateEmergencyCredentials(email)
      if (rotated) {
        tokensRotated++
      }
    }
  }

  return {
    processed: events.length,
    alertsSent,
    tokensRotated,
  }
}

/**
 * Send alert to admin users
 *
 * In production, this would send emails to admins.
 * For now, logs to console and could be extended to use
 * notification system, Slack, email, etc.
 */
async function sendAdminAlert(alert: {
  type: 'emergency_login' | 'suspicious_activity'
  email: string
  message: string
  events: EmergencyLoginEvent[]
  sourceIP: string
}): Promise<void> {
  // Always log the alert
  console.warn(`[ADMIN ALERT] ${alert.type}: ${alert.message}`)
  console.warn(`[ADMIN ALERT] Source IP: ${alert.sourceIP}`)

  // Send email to admin users
  try {
    const payload = await getPayload({ config })
    const admins = await payload.find({
      collection: 'users',
      where: { role: { equals: 'admin' } },
      limit: 50,
      depth: 0,
    })

    const adminEmails = admins.docs.map((u) => u.email).filter(Boolean)
    if (adminEmails.length > 0) {
      await sendAdminAlertEmail(adminEmails, {
        type: alert.type,
        email: alert.email,
        message: alert.message,
        sourceIP: alert.sourceIP,
        eventCount: alert.events.length,
      })
    }
  } catch (emailError) {
    // Fire-and-forget — don't fail telemetry processing if email fails
    console.error('[ADMIN ALERT] Failed to send email alert:', emailError)
  }
}

/**
 * Rotate emergency credentials for a user
 *
 * Called proactively when suspicious activity is detected.
 * This is safe because it's a one-way operation (Brand Platform → WordPress).
 */
async function rotateEmergencyCredentials(email: string): Promise<boolean> {
  try {
    const payload = await getPayload({ config })

    // Find user by email
    const users = await payload.find({
      collection: 'users',
      where: { email: { equals: email } },
      limit: 1,
    })

    if (users.docs.length === 0) {
      console.warn(`[Telemetry] User not found for token rotation: ${email}`)
      return false
    }

    const user = users.docs[0]

    // Generate new emergency credentials and sync to WordPress
    await generateAndSyncEmergencyCredentials(String(user.id), email)

    console.log(`[Telemetry] Successfully rotated emergency credentials for ${email}`)
    return true
  } catch (error) {
    console.error(`[Telemetry] Failed to rotate credentials for ${email}:`, error)
    return false
  }
}

/**
 * OPTIONS handler for CORS preflight
 */
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...(process.env.WORDPRESS_URL && {
        'Access-Control-Allow-Origin': process.env.WORDPRESS_URL,
      }),
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-SSO-Signature, X-SSO-Timestamp',
      'Access-Control-Max-Age': '86400',
    },
  })
}
