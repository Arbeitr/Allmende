import { randomUUID } from 'node:crypto'
import { createLogger } from '@/lib/logger'

/**
 * Minimal Sentry-protocol reporter for GlitchTip (https://glitchtip.com), no SDK: only the
 * fields built here are ever sent, so nothing is collected implicitly. No-op without GLITCHTIP_DSN.
 */

const log = createLogger('error-tracking')

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const maskEmails = (value: string) => value.replace(EMAIL, '[email]')

export interface TrackedEvent {
  event_id: string
  timestamp: string
  level: 'error' | 'warning' | 'info'
  platform: 'node'
  environment?: string
  release?: string
  message?: string
  tags?: Record<string, string>
  extra?: Record<string, string | number | boolean | undefined>
  exception?: { values: { type: string; value: string; stacktrace?: { frames: StackFrame[] } }[] }
  // Present only so scrubEvent can guarantee they never leave
  user?: unknown
  server_name?: string
  breadcrumbs?: unknown
  request?: { url?: string; cookies?: unknown; headers?: unknown; data?: unknown; query_string?: unknown }
}

interface StackFrame {
  function?: string
  filename?: string
  lineno?: number
  colno?: number
}

/** Strips personal data (user, cookies, headers, query strings, breadcrumbs, emails in messages). */
export function scrubEvent<T extends TrackedEvent>(event: T): T {
  delete event.user
  delete event.server_name
  delete event.breadcrumbs
  if (event.message) event.message = maskEmails(event.message)
  for (const exception of event.exception?.values ?? []) {
    exception.value = maskEmails(exception.value)
  }
  if (event.request) {
    delete event.request.cookies
    delete event.request.headers
    delete event.request.data
    if (event.request.url) event.request.url = event.request.url.split('?')[0]
    delete event.request.query_string
  }
  return event
}

function parseDsn(dsn: string): { url: string; auth: string } | null {
  try {
    const parsed = new URL(dsn)
    const projectId = parsed.pathname.replace(/^\/+/, '')
    if (!parsed.username || !projectId) return null
    return {
      url: `${parsed.protocol}//${parsed.host}/api/${projectId}/store/`,
      auth: `Sentry sentry_version=7, sentry_client=brand-platform/1.0, sentry_key=${parsed.username}`,
    }
  } catch {
    return null
  }
}

function parseFrames(stack: string | undefined): StackFrame[] {
  if (!stack) return []
  const frames: StackFrame[] = []
  for (const line of stack.split('\n').slice(1)) {
    const match = line.match(/^\s*at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?$/)
    if (match) {
      frames.push({
        function: match[1],
        filename: match[2],
        lineno: Number(match[3]),
        colno: Number(match[4]),
      })
    }
  }
  // Sentry expects the oldest frame first
  return frames.reverse()
}

async function send(event: TrackedEvent): Promise<void> {
  const dsn = process.env.GLITCHTIP_DSN ? parseDsn(process.env.GLITCHTIP_DSN) : null
  if (!dsn) return
  try {
    const response = await fetch(dsn.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Sentry-Auth': dsn.auth },
      body: JSON.stringify(scrubEvent(event)),
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) log.warn({ status: response.status }, 'Error tracker rejected event')
  } catch (error) {
    log.warn({ err: error }, 'Could not reach error tracker')
  }
}

function baseEvent(level: TrackedEvent['level']): TrackedEvent {
  return {
    event_id: randomUUID().replace(/-/g, ''),
    timestamp: new Date().toISOString(),
    level,
    platform: 'node',
    environment: process.env.NODE_ENV,
    release: process.env.APP_VERSION,
  }
}

export function captureError(error: unknown, tags: Record<string, string> = {}): void {
  if (!process.env.GLITCHTIP_DSN) return
  const err = error instanceof Error ? error : new Error(String(error))
  void send({
    ...baseEvent('error'),
    tags,
    exception: {
      values: [
        {
          type: err.name,
          value: err.message,
          stacktrace: { frames: parseFrames(err.stack) },
        },
      ],
    },
  })
}

export function captureSecurityMessage(
  type: string,
  extra: Record<string, string | number | boolean | undefined>,
): void {
  if (!process.env.GLITCHTIP_DSN) return
  void send({ ...baseEvent('error'), message: `security.${type}`, tags: { securityEvent: type }, extra })
}
