import { AsyncLocalStorage } from 'node:async_hooks'
import { createHmac, randomUUID } from 'node:crypto'
import pino, { type Logger } from 'pino'
import { logShipperStream } from '@/lib/log-shipper'

const REDACT_KEYS = [
  'email',
  'password',
  'token',
  'secret',
  'authorization',
  'cookie',
  'backupCodes',
  'totp',
  'ip',
  'ipAddress',
]

export const REDACT_PATHS = REDACT_KEYS.flatMap((key) => [
  key,
  `*.${key}`,
  `req.headers.${key}`,
  `headers.${key}`,
])

/** Per-request context; every log line written inside `runWithRequestId` carries the id. */
const requestContext = new AsyncLocalStorage<{ requestId: string }>()

export function runWithRequestId<T>(requestId: string, fn: () => T): T {
  return requestContext.run({ requestId }, fn)
}

const isDev = process.env.NODE_ENV === 'development'

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi

/** Standard error serializer with email addresses masked in message and stack. */
function serializeError(error: unknown) {
  const serialized = pino.stdSerializers.err(error as Error)
  if (typeof serialized.message === 'string')
    serialized.message = serialized.message.replace(EMAIL, '[email]')
  if (typeof serialized.stack === 'string')
    serialized.stack = serialized.stack.replace(EMAIL, '[email]')
  return serialized
}

const shipLogs = process.env.NODE_ENV === 'production' && process.env.NEXT_RUNTIME === 'nodejs'

export const logger: Logger = pino(
  {
    serializers: { err: serializeError },
    level: process.env.LOG_LEVEL || (isDev ? 'debug' : 'info'),
    base: { service: 'brand-platform' },
    mixin: () => requestContext.getStore() ?? {},
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: { level: (label) => ({ level: label }) },
    redact: { paths: REDACT_PATHS, censor: '[redacted]' },
  },
  shipLogs
    ? pino.multistream([
        { stream: process.stdout },
        { level: 'warn', stream: logShipperStream },
      ])
    : undefined,
)

/** Child logger bound to a module name, e.g. `createLogger('invitations')`. */
export function createLogger(module: string, bindings: Record<string, unknown> = {}): Logger {
  return logger.child({ module, ...bindings })
}

/**
 * Stable, non-reversible identifier for correlating log lines about the same person
 * (e.g. an email address) without writing the personal data itself.
 */
export function hashIdentifier(value: string): string {
  const key = process.env.LOG_HASH_SECRET || process.env.PAYLOAD_SECRET || 'brand-platform-log'
  return createHmac('sha256', key).update(value.trim().toLowerCase()).digest('hex').slice(0, 16)
}

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/

/** Reuses a well-formed `x-request-id` (set by Caddy) or generates one. */
export function getRequestId(request?: { headers: Headers }): string {
  const incoming = request?.headers.get('x-request-id')
  return incoming && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID()
}

/** Logger bound to the request id and route; add the id to responses via `x-request-id`. */
export function getRequestLogger(
  request: { headers: Headers; method?: string; url?: string },
  module: string,
): { log: Logger; requestId: string } {
  const requestId = getRequestId(request)
  return { requestId, log: createLogger(module, { requestId }) }
}
