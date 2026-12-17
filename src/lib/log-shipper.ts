/**
 * Ships warn+ pino lines to GlitchTip's Logs tab as Sentry structured-log envelopes (no SDK).
 * It receives lines after pino's redaction, and masks e-mail addresses once more. It never
 * logs itself and is a no-op without GLITCHTIP_DSN, so it cannot loop or break logging.
 */

const FLUSH_INTERVAL_MS = 5000
const MAX_BATCH = 50
const MAX_BUFFER = 500
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi

type Attribute = { value: string | number | boolean; type: 'string' | 'integer' | 'double' | 'boolean' }

interface LogItem {
  timestamp: number
  trace_id: string
  level: 'warn' | 'error' | 'fatal'
  body: string
  attributes: Record<string, Attribute>
}

const LEVELS: Record<string, LogItem['level']> = { warn: 'warn', error: 'error', fatal: 'fatal' }
const SKIPPED_KEYS = new Set(['level', 'time', 'msg', 'service'])

let buffer: LogItem[] = []
let timer: ReturnType<typeof setTimeout> | undefined

const mask = (value: string) => value.replace(EMAIL, '[email]')

function toAttribute(value: unknown): Attribute | null {
  if (typeof value === 'string') return { value: mask(value).slice(0, 1000), type: 'string' }
  if (typeof value === 'boolean') return { value, type: 'boolean' }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { value, type: Number.isInteger(value) ? 'integer' : 'double' }
  }
  return null
}

function toItem(line: string): LogItem | null {
  let record: Record<string, unknown>
  try {
    record = JSON.parse(line)
  } catch {
    return null
  }
  const level = LEVELS[String(record.level)]
  if (!level) return null

  const attributes: Record<string, Attribute> = {}
  for (const [key, value] of Object.entries(record)) {
    if (SKIPPED_KEYS.has(key)) continue
    if (key === 'err' && value && typeof value === 'object') {
      const err = value as { type?: unknown; message?: unknown; stack?: unknown }
      for (const [name, part] of Object.entries({ 'error.type': err.type, 'error.message': err.message, 'error.stack': err.stack })) {
        const attribute = toAttribute(part)
        if (attribute) attributes[name] = attribute
      }
      continue
    }
    const attribute = toAttribute(value)
    if (attribute) attributes[key] = attribute
  }

  const time = typeof record.time === 'string' ? Date.parse(record.time) : Date.now()
  return {
    timestamp: (Number.isNaN(time) ? Date.now() : time) / 1000,
    trace_id: crypto.randomUUID().replace(/-/g, ''),
    level,
    body: mask(typeof record.msg === 'string' ? record.msg : '(no message)'),
    attributes,
  }
}

async function flush(): Promise<void> {
  timer = undefined
  const dsn = process.env.GLITCHTIP_DSN
  if (!dsn || buffer.length === 0) {
    buffer = []
    return
  }
  const items = buffer.splice(0, MAX_BATCH)
  try {
    const parsed = new URL(dsn)
    const projectId = parsed.pathname.replace(/^\/+/, '')
    const body = [
      JSON.stringify({ sent_at: new Date().toISOString(), dsn }),
      JSON.stringify({ type: 'log', item_count: items.length, content_type: 'application/vnd.sentry.items.log+json' }),
      JSON.stringify({ items }),
    ].join('\n')
    await fetch(`${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=brand-platform/1.0, sentry_key=${parsed.username}`,
      },
      body,
      signal: AbortSignal.timeout(5000),
    })
  } catch {
    // Dropped on purpose: logs must never affect the application
  }
  if (buffer.length > 0) schedule()
}

function schedule(): void {
  if (timer) return
  timer = setTimeout(() => void flush(), FLUSH_INTERVAL_MS)
  timer.unref?.()
}

/** Destination for pino's multistream. */
export const logShipperStream = {
  write(line: string): void {
    if (!process.env.GLITCHTIP_DSN) return
    const item = toItem(line)
    if (!item) return
    if (buffer.length >= MAX_BUFFER) buffer.shift()
    buffer.push(item)
    if (buffer.length >= MAX_BATCH) void flush()
    else schedule()
  },
}
