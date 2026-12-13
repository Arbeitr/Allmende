import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  authRateLimiterByIP,
  authFailureLimiterByUser,
  telemetryRateLimiter,
  checkAuthRateLimitByIP,
  checkUserLockout,
  recordAuthFailure,
  checkTelemetryRateLimit,
  checkAuthRateLimits,
} from '@/lib/rate-limiter'

afterEach(() => vi.restoreAllMocks())

describe('rate limiter failure policy', () => {
  it('fails closed for auth paths when the store errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(authRateLimiterByIP, 'consume').mockRejectedValue(new Error('db down'))
    vi.spyOn(authFailureLimiterByUser, 'get').mockRejectedValue(new Error('db down'))
    vi.spyOn(authFailureLimiterByUser, 'consume').mockRejectedValue(new Error('db down'))

    expect(await checkAuthRateLimitByIP('1.2.3.4')).toMatchObject({ allowed: false, unavailable: true })
    expect(await checkUserLockout('u')).toMatchObject({ allowed: false, unavailable: true })
    expect(await recordAuthFailure('u')).toMatchObject({ allowed: false, unavailable: true })

    const res = await checkAuthRateLimits(new Request('http://x', { headers: { 'x-real-ip': '1.2.3.4' } }))
    expect(res?.status).toBe(503)
  })

  it('fails open for telemetry when the store errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(telemetryRateLimiter, 'consume').mockRejectedValue(new Error('db down'))
    expect((await checkTelemetryRateLimit('1.2.3.4')).allowed).toBe(true)
  })
})
