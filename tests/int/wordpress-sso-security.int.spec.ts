import * as crypto from 'crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mapBridgeRole } from '@/lib/access/map-bridge-role'
import { getClientIP } from '@/lib/rate-limiter'
import { verifyWordPressSignature } from '@/lib/wordpress-secrets'

const sign = (message: string, secret: string) =>
  crypto.createHmac('sha256', secret).update(message).digest('hex')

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
