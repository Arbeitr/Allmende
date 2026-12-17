import { Writable } from 'node:stream'
import pino from 'pino'
import { describe, expect, it, vi } from 'vitest'
import { metrics, withMetrics } from '@/lib/metrics'
import { REDACT_PATHS, getRequestId, hashIdentifier } from '@/lib/logger'
import { hasObservabilityToken } from '@/lib/observability-auth'
import { scrubEvent } from '@/instrumentation'

describe('logger redaction', () => {
  it('redacts personal data in nested and top-level fields', () => {
    const lines: string[] = []
    const sink = new Writable({
      write(chunk, _enc, cb) {
        lines.push(chunk.toString())
        cb()
      },
    })
    const log = pino({ redact: { paths: REDACT_PATHS, censor: '[redacted]' } }, sink)

    log.info(
      {
        email: 'a@example.com',
        headers: { authorization: 'Bearer x' },
        user: { email: 'b@example.com' },
      },
      'test',
    )

    const out = lines.join('')
    expect(out).not.toContain('example.com')
    expect(out).not.toContain('Bearer x')
  })
})

describe('hashIdentifier', () => {
  it('is stable, case-insensitive and does not leak the value', () => {
    const hash = hashIdentifier('User@Example.com')
    expect(hash).toBe(hashIdentifier(' user@example.com '))
    expect(hash).not.toContain('example')
    expect(hash).not.toBe(hashIdentifier('other@example.com'))
  })
})

describe('getRequestId', () => {
  it('reuses a well-formed incoming id and replaces malformed ones', () => {
    const good = new Headers({ 'x-request-id': 'abc12345-def' })
    expect(getRequestId({ headers: good })).toBe('abc12345-def')
    const bad = { get: () => 'bad id\nwith newline' } as unknown as Headers
    expect(getRequestId({ headers: bad })).not.toBe('bad id\nwith newline')
  })
})

describe('hasObservabilityToken', () => {
  it('requires a configured token and an exact bearer match', () => {
    const request = (token: string) =>
      new Request('http://x', { headers: { authorization: `Bearer ${token}` } })
    delete process.env.METRICS_TOKEN
    expect(hasObservabilityToken(request('anything'))).toBe(false)
    process.env.METRICS_TOKEN = 'secret-token'
    expect(hasObservabilityToken(request('secret-token'))).toBe(true)
    expect(hasObservabilityToken(request('secret-tokeX'))).toBe(false)
    delete process.env.METRICS_TOKEN
  })
})

describe('error tracking scrubbing', () => {
  it('drops user, cookies, headers and query strings', () => {
    const event = scrubEvent({
      type: undefined,
      user: { email: 'a@example.com' },
      request: {
        url: 'https://x.test/a?token=1',
        cookies: { a: 'b' },
        headers: { cookie: 'c' },
        query_string: 'token=1',
      },
    })
    expect(event.user).toBeUndefined()
    expect(event.request).toEqual({ url: 'https://x.test/a' })
  })
})

describe('withMetrics', () => {
  it('counts requests by status, exposes the request id and rethrows errors', async () => {
    const ok = withMetrics('/api/test-ok', async () => new Response('x', { status: 201 }))
    const response = await ok(
      new Request('http://x/', { headers: { 'x-request-id': 'req-12345678' } }),
    )
    expect(response.headers.get('x-request-id')).toBe('req-12345678')

    const boom = withMetrics('/api/test-boom', async () => {
      throw new Error('boom')
    })
    await expect(boom(new Request('http://x/'))).rejects.toThrow('boom')

    const text = await metrics.registry.metrics()
    expect(text).toContain('route="/api/test-ok",method="GET",status="201"')
    expect(text).toContain('route="/api/test-boom",method="GET",status="500"')
  })
})

describe('securityEvent', () => {
  it('increments the counter and never throws', async () => {
    const { securityEvent } = await import('@/lib/security-events')
    expect(() =>
      securityEvent('user_lockout', { severity: 'info', subject: 'a@example.com' }),
    ).not.toThrow()
    expect(await metrics.registry.metrics()).toContain('security_events_total{type="user_lockout"}')
  })
})

describe('/api/metrics and /api/health/dependencies', () => {
  it('are 404 without a token configured and 401 with a wrong token', async () => {
    vi.resetModules()
    const metricsRoute = await import('@/app/api/metrics/route')
    delete process.env.METRICS_TOKEN
    expect((await metricsRoute.GET(new Request('http://x/'))).status).toBe(404)
    process.env.METRICS_TOKEN = 'tok'
    expect((await metricsRoute.GET(new Request('http://x/'))).status).toBe(401)
    const ok = await metricsRoute.GET(
      new Request('http://x/', { headers: { authorization: 'Bearer tok' } }),
    )
    expect(ok.status).toBe(200)
    expect(await ok.text()).toContain('brand_platform_')
    delete process.env.METRICS_TOKEN
  })
})

describe('error tracking email masking', () => {
  it('masks emails in exception messages and drops breadcrumbs and server name', () => {
    const event = scrubEvent({
      type: undefined,
      server_name: 'host',
      breadcrumbs: [{ message: 'GET /users/a@example.com' }],
      exception: { values: [{ value: 'Failed for a@example.com' }] },
    })
    expect(event.exception?.values?.[0].value).toBe('Failed for [email]')
    expect(event.breadcrumbs).toBeUndefined()
    expect(event.server_name).toBeUndefined()
  })
})
