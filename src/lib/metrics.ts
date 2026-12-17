import { getRequestId, runWithRequestId, createLogger } from '@/lib/logger'
import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from 'prom-client'

type MetricsGlobal = typeof globalThis & { __brandPlatformMetrics?: ReturnType<typeof create> }

function create() {
  const registry = new Registry()
  collectDefaultMetrics({ register: registry, prefix: 'brand_platform_' })

  return {
    registry,
    httpRequests: new Counter({
      name: 'brand_platform_http_requests_total',
      help: 'API requests by route, method and status class',
      labelNames: ['route', 'method', 'status'] as const,
      registers: [registry],
    }),
    httpDuration: new Histogram({
      name: 'brand_platform_http_request_duration_seconds',
      help: 'API request latency',
      labelNames: ['route', 'method'] as const,
      buckets: [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [registry],
    }),
    securityEvents: new Counter({
      name: 'brand_platform_security_events_total',
      help: 'Security-relevant events by type',
      labelNames: ['type'] as const,
      registers: [registry],
    }),
    rateLimitHits: new Counter({
      name: 'brand_platform_rate_limit_hits_total',
      help: 'Requests rejected by a rate limiter',
      labelNames: ['limiter'] as const,
      registers: [registry],
    }),
    dbUp: new Gauge({
      name: 'brand_platform_db_up',
      help: '1 if the last database readiness check succeeded',
      registers: [registry],
    }),
  }
}

const log = createLogger('http')

// Shared across hot reloads and route bundles so metrics are registered once
const globalRef = globalThis as MetricsGlobal
export const metrics = (globalRef.__brandPlatformMetrics ??= create())

/** Wraps a route handler to record request count, status and latency. */
export function withMetrics<Req extends Request, Args extends unknown[], Res extends Response>(
  route: string,
  handler: (request: Req, ...args: Args) => Promise<Res>,
) {
  return async (request: Req, ...args: Args): Promise<Res> => {
    const requestId = getRequestId(request)
    const end = metrics.httpDuration.startTimer({ route, method: request.method })
    return runWithRequestId(requestId, async () => {
      try {
        const response = await handler(request, ...args)
        metrics.httpRequests.inc({ route, method: request.method, status: String(response.status) })
        try {
          response.headers.set('x-request-id', requestId)
        } catch {
          // Immutable response headers (e.g. redirects from fetch); the id stays in the logs
        }
        return response
      } catch (error) {
        metrics.httpRequests.inc({ route, method: request.method, status: '500' })
        log.error({ err: error, route }, 'Unhandled error in route handler')
        throw error
      } finally {
        end()
      }
    })
  }
}
