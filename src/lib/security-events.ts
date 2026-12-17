import * as Sentry from '@sentry/nextjs'
import { createLogger, hashIdentifier } from '@/lib/logger'
import { metrics } from '@/lib/metrics'

const log = createLogger('security')

export type SecurityEventType =
  | 'rate_limit_exceeded'
  | 'rate_limiter_unavailable'
  | 'user_lockout'
  | 'sso_failure'
  | 'telemetry_signature_invalid'
  | 'emergency_login'
  | 'suspicious_emergency_activity'

export type SecuritySeverity = 'info' | 'warning' | 'critical'

export interface SecurityEventContext {
  severity?: SecuritySeverity
  /** Personal identifier (e.g. email); only a keyed hash is logged. */
  subject?: string
  message?: string
  requestId?: string
  details?: Record<string, string | number | boolean | undefined>
}

const ALERT_COOLDOWN_MS = 15 * 60 * 1000
const lastAlertAt = new Map<string, number>()

async function alertAdmins(type: SecurityEventType, message: string, subjectHash?: string) {
  const key = `${type}:${subjectHash ?? ''}`
  const now = Date.now()
  if (now - (lastAlertAt.get(key) ?? 0) < ALERT_COOLDOWN_MS) return
  lastAlertAt.set(key, now)

  try {
    // Loaded lazily: payload.config imports modules that in turn emit security events
    const [{ default: config }, { getPayload }, { sendAdminAlertEmail }] = await Promise.all([
      import('@payload-config'),
      import('payload'),
      import('@/lib/email'),
    ])
    const payload = await getPayload({ config })
    const admins = await payload.find({
      collection: 'users',
      where: { role: { equals: 'admin' } },
      limit: 50,
      depth: 0,
    })
    const adminEmails = admins.docs.map((u) => u.email).filter(Boolean)
    await sendAdminAlertEmail(adminEmails, {
      type,
      email: subjectHash ? `(hashed) ${subjectHash}` : '-',
      message,
      sourceIP: '-',
      eventCount: 1,
    })
  } catch (error) {
    log.error(
      { err: error, event: 'security.alert_failed', alertType: type },
      'Failed to send security alert',
    )
  }
}

/**
 * Single entry point for security events: structured log, Prometheus counter,
 * GlitchTip message and (for critical events, rate-limited) an admin email.
 * Never throws.
 */
export function securityEvent(type: SecurityEventType, ctx: SecurityEventContext = {}): void {
  const severity = ctx.severity ?? 'warning'
  const subjectHash = ctx.subject ? hashIdentifier(ctx.subject) : undefined
  const message = ctx.message ?? type

  try {
    metrics.securityEvents.inc({ type })
    log[severity === 'critical' ? 'error' : severity === 'warning' ? 'warn' : 'info'](
      { event: `security.${type}`, subject: subjectHash, requestId: ctx.requestId, ...ctx.details },
      message,
    )

    if (severity === 'critical') {
      Sentry.captureMessage(`security.${type}`, {
        level: 'error',
        tags: { securityEvent: type },
        extra: { subject: subjectHash, ...ctx.details },
      })
      void alertAdmins(type, message, subjectHash)
    }
  } catch {
    // Observability must never break the request path
  }
}
