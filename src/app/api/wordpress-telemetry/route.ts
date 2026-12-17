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
import {
  checkTelemetryRateLimit,
  checkTelemetryRateLimitByUrl,
  getClientIP,
  getRateLimitHeaders,
} from '@/lib/rate-limiter'
import { sendAdminAlertEmail } from '@/lib/email'
import { getWordPressVerificationSecrets, verifyWordPressSignature } from '@/lib/wordpress-secrets'

import { createLogger, hashIdentifier } from '@/lib/logger'
import { securityEvent } from '@/lib/security-events'

import { withMetrics } from '@/lib/metrics'
const log = createLogger('wordpress-telemetry')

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
async function handlePOST(request: Request) {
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
  if (getWordPressVerificationSecrets().length === 0) {
    log.error('WORDPRESS_SSO_SECRET not configured')
    return NextResponse.json({ error: 'SSO not configured' }, { status: 500 })
  }

  // Signature is computed over wordpress_url:timestamp
  if (
    typeof payload.wordpress_url !== 'string' ||
    !verifyWordPressSignature(`${payload.wordpress_url}:${timestamp}`, signature)
  ) {
    securityEvent('telemetry_signature_invalid', {
      severity: 'critical',
      message: 'Invalid WordPress telemetry signature',
      details: { ip },
    })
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
        log.warn({ received: payload.wordpress_url }, 'WordPress URL mismatch')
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
): Promise<{ processed: number; alertsSent: number }> {
  let alertsSent = 0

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
      log.error({ err, user: hashIdentifier(event.email) }, 'Failed to persist audit log')
    }
  }

  // Group events by email to detect patterns
  const eventsByEmail = new Map<string, EmergencyLoginEvent[]>()

  for (const event of events) {
    const existing = eventsByEmail.get(event.email) || []
    existing.push(event)
    eventsByEmail.set(event.email, existing)

    // Log each event
    log.info(
      {
        event: 'telemetry.emergency_login',
        method: event.method,
        success: event.success,
        user: hashIdentifier(event.email),
        failureReason: event.success ? undefined : event.failure_reason,
        occurredAt: new Date(event.timestamp).toISOString(),
      },
      'Emergency login reported by WordPress',
    )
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

    // Alert on multiple failures (suspicious activity)
    if (failedAttempts >= FAILED_ATTEMPTS_THRESHOLD) {
      securityEvent('suspicious_emergency_activity', {
        severity: 'warning',
        subject: email,
        details: { failedAttempts },
      })

      await sendAdminAlert({
        type: 'suspicious_activity',
        email,
        message: `Suspicious activity detected: ${failedAttempts} failed emergency login attempts for ${email}`,
        events: userEvents.filter((e) => !e.success),
        sourceIP,
      })
      alertsSent++
    }
  }

  return {
    processed: events.length,
    alertsSent,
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
  log.warn(
    { event: 'admin_alert', alertType: alert.type, user: hashIdentifier(alert.email) },
    'Admin alert',
  )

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
    log.error({ err: emailError }, 'Failed to send admin alert email')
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

export const POST = withMetrics('/api/wordpress-telemetry', handlePOST)
