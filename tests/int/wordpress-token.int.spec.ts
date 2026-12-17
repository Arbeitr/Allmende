// @vitest-environment node
// jose rejects jsdom's Uint8Array realm
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const getSession = vi.fn()
const generateAndSyncEmergencyCredentials = vi.fn()
const logError = vi.fn()

vi.mock('@/lib/logger', () => ({
  createLogger: () => ({ error: logError, info: vi.fn(), warn: vi.fn() }),
  hashIdentifier: (v: string) => `hash-${v}`,
  getRequestId: () => 'test-request-id',
  runWithRequestId: (_id: string, fn: () => unknown) => fn(),
}))

vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('payload', () => ({
  getPayload: async () => ({
    find: async () => ({ docs: [] }),
    update: vi.fn(),
  }),
}))
vi.mock('@payload-config', () => ({ default: Promise.resolve({}) }))
vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession } },
  generateAndSyncEmergencyCredentials,
}))
vi.mock('@/lib/rate-limiter', () => ({
  checkAuthRateLimits: async () => null,
  clearAuthFailures: async () => {},
  getClientIP: () => '127.0.0.1',
}))
vi.mock('@/lib/platform-settings', () => ({
  getPlatformSettings: async () => ({}),
  resolveSettings: () => ({ wordpressSsoEnabled: true }),
}))

const loadPost = async () => {
  vi.resetModules()
  const { POST } = await import('@/app/api/auth/wordpress-token/route')
  return () =>
    POST(new Request('http://localhost/api/auth/wordpress-token', { method: 'POST' }) as never)
}

describe('POST /api/auth/wordpress-token', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getSession.mockResolvedValue({ user: { id: 'u1', email: 'a@b.test', role: 'viewer' } })
    vi.stubEnv('WORDPRESS_SSO_SECRET', 'test-secret-test-secret-test-secret')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('returns 500 and logs once when WORDPRESS_URL is unset', async () => {
    vi.stubEnv('WORDPRESS_URL', '')
    const post = await loadPost()

    const first = await post()
    const second = await post()

    expect(first.status).toBe(500)
    expect(await first.json()).toEqual({ error: 'WordPress SSO not configured' })
    expect(second.status).toBe(500)
    expect(logError).toHaveBeenCalledTimes(1)
    expect(generateAndSyncEmergencyCredentials).not.toHaveBeenCalled()
  })

  it('returns 500 when WORDPRESS_URL is not http(s)', async () => {
    vi.stubEnv('WORDPRESS_URL', 'javascript:alert(1)')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const post = await loadPost()

    const res = await post()

    expect(res.status).toBe(500)
  })

  it('redirects to the configured host without a double slash', async () => {
    vi.stubEnv('WORDPRESS_URL', 'https://wp.example.com/')
    const post = await loadPost()

    const res = await post()
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.redirectUrl.startsWith('https://wp.example.com/wp-login.php?sso_token=')).toBe(true)
  })
})
