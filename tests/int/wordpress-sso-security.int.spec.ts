// @vitest-environment node
// jose rejects jsdom's Uint8Array realm
import * as crypto from 'crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mapBridgeRole } from '@/lib/access/map-bridge-role'
import { getClientIP } from '@/lib/rate-limiter'
import { verifyWordPressSignature } from '@/lib/wordpress-secrets'
import { GET, POST } from '@/app/api/auth/wp-challenge/route'

const getSession = vi.hoisted(() => vi.fn())

vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession } } }))
vi.mock('@/lib/platform-settings', () => ({
  getPlatformSettings: async () => ({}),
  resolveSettings: () => ({ wordpressSsoEnabled: true }),
}))
vi.mock('@/lib/rate-limiter', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rate-limiter')>()),
  checkAuthRateLimits: async () => null,
  clearAuthFailures: async () => {},
}))

const sign = (message: string, secret: string) =>
  crypto.createHmac('sha256', secret).update(message).digest('hex')

describe('wp-challenge two-factor requirement', () => {
  const secret = 'test-secret-test-secret-test-secret'
  const callback = 'https://wp.example.com/sso'
  const url = 'https://platform.example.com/api/auth/wp-challenge'

  const challenge = () => {
    const nonce = 'nonce'
    const timestamp = String(Date.now())
    const signature = sign(`${nonce}:${timestamp}:${callback}`, secret)
    return { nonce, timestamp, callback, signature }
  }

  const signIn = (role: string) =>
    getSession.mockResolvedValue({
      user: { id: 'u1', email: 'a@b.test', role, twoFactorEnabled: false },
    })

  const post = () =>
    POST(new Request(url, { method: 'POST', body: JSON.stringify(challenge()) }))

  beforeEach(() => {
    vi.stubEnv('WORDPRESS_SSO_SECRET', secret)
    vi.stubEnv('WORDPRESS_URL', 'https://wp.example.com')
    vi.stubEnv('BETTER_AUTH_URL', 'https://platform.example.com')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('rejects a creator without 2FA on POST', async () => {
    signIn('creator')

    const res = await post()

    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({
      requiresTwoFactor: true,
      redirectTo: '/settings/two-factor',
    })
  })

  it('issues a response to a viewer without 2FA on POST', async () => {
    signIn('viewer')

    const res = await post()

    expect(res.status).toBe(200)
    expect((await res.json()).redirectUrl).toContain('sso_response=')
  })

  it('sends a creator without 2FA to 2FA setup on GET', async () => {
    signIn('creator')

    const res = await GET(new Request(`${url}?${new URLSearchParams(challenge())}`))

    expect(res.headers.get('location')).toBe('https://platform.example.com/settings/two-factor')
  })
})

describe('verifyWordPressSignature', () => {
  const original = {
    secret: process.env.WORDPRESS_SSO_SECRET,
    previous: process.env.WORDPRESS_SSO_SECRET_PREVIOUS,
  }

  beforeEach(() => {
    process.env.WORDPRESS_SSO_SECRET = 'current-secret'
    delete process.env.WORDPRESS_SSO_SECRET_PREVIOUS
  })

  afterEach(() => {
    process.env.WORDPRESS_SSO_SECRET = original.secret
    process.env.WORDPRESS_SSO_SECRET_PREVIOUS = original.previous
    if (original.secret === undefined) delete process.env.WORDPRESS_SSO_SECRET
    if (original.previous === undefined) delete process.env.WORDPRESS_SSO_SECRET_PREVIOUS
  })

  it('accepts a signature built like the PHP plugin (home_url:timestamp)', () => {
    const message = 'https://wp.example.com:1700000000000'
    expect(verifyWordPressSignature(message, sign(message, 'current-secret'))).toBe(true)
  })

  it('rejects malformed signatures instead of throwing', () => {
    expect(verifyWordPressSignature('m', 'not-hex')).toBe(false)
    expect(verifyWordPressSignature('m', 'abcd')).toBe(false)
    expect(verifyWordPressSignature('m', '')).toBe(false)
  })

  it('rejects a signature over a different message', () => {
    expect(verifyWordPressSignature('a', sign('b', 'current-secret'))).toBe(false)
  })

  it('accepts the previous secret only while it is configured', () => {
    const signature = sign('m', 'old-secret')
    expect(verifyWordPressSignature('m', signature)).toBe(false)
    process.env.WORDPRESS_SSO_SECRET_PREVIOUS = 'old-secret'
    expect(verifyWordPressSignature('m', signature)).toBe(true)
  })
})

describe('mapBridgeRole', () => {
  it('keeps sub-admin and other persistent roles', () => {
    expect(mapBridgeRole('admin')).toBe('admin')
    expect(mapBridgeRole('sub-admin')).toBe('sub-admin')
    expect(mapBridgeRole('creator')).toBe('creator')
    expect(mapBridgeRole('viewer')).toBe('viewer')
  })

  it('falls back to viewer for unknown and transient roles', () => {
    expect(mapBridgeRole('yunohost_setup')).toBe('viewer')
    expect(mapBridgeRole('root')).toBe('viewer')
    expect(mapBridgeRole(undefined)).toBe('viewer')
  })
})

describe('getClientIP', () => {
  const req = (headers: Record<string, string>) =>
    new Request('http://localhost/api/test', { headers })

  it('uses X-Real-IP and ignores a spoofed X-Forwarded-For', () => {
    expect(getClientIP(req({ 'x-forwarded-for': '1.2.3.4', 'x-real-ip': '203.0.113.9' }))).toBe(
      '203.0.113.9',
    )
  })

  it('does not trust X-Forwarded-For when X-Real-IP is missing', () => {
    expect(getClientIP(req({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }))).toBe('unknown')
  })

  it('returns unknown when no header is present', () => {
    expect(getClientIP(req({}))).toBe('unknown')
  })
})
