// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { logMock } from './helpers/mock-req'

const {
  getSession,
  signOut,
  adapter,
  payloadMock,
  settings,
  pending,
  limiter,
  verifyOtp,
  applyInvitationToUser,
} = vi.hoisted(() => {
  const getSession = vi.fn()
  const signOut = vi.fn()
  const adapter = {
    findUserById: vi.fn(),
    updateUser: vi.fn(),
    deleteSession: vi.fn(),
    findAccounts: vi.fn(),
    deleteAccount: vi.fn(),
    linkAccount: vi.fn(),
    createSession: vi.fn(),
  }
  const payloadMock = { find: vi.fn(), findByID: vi.fn(), update: vi.fn(), create: vi.fn() }
  const settings = vi.fn()
  const pending = {
    createPendingSession: vi.fn(),
    getPendingSession: vi.fn(),
    deletePendingSession: vi.fn(),
    getUserTotpSecret: vi.fn(),
    claimTotpCode: vi.fn(),
    isTotpCodeUsed: vi.fn(),
  }
  const limiter = {
    checkYunohostFinalizeRateLimit: vi.fn(),
    checkUserLockout: vi.fn(),
    recordAuthFailure: vi.fn(),
    clearAuthFailures: vi.fn(),
  }
  const verifyOtp = vi.fn()
  const applyInvitationToUser = vi.fn()

  return {
    getSession,
    signOut,
    adapter,
    payloadMock,
    settings,
    pending,
    limiter,
    verifyOtp,
    applyInvitationToUser,
  }
})

vi.mock('@/lib/logger', () => logMock())
vi.mock('@/lib/security-events', () => ({ securityEvent: vi.fn() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('payload', () => ({ getPayload: async () => payloadMock }))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@/lib/auth', () => ({
  auth: {
    api: {
      getSession: (...a: unknown[]) => getSession(...a),
      signOut: (...a: unknown[]) => signOut(...a),
    },
    $context: Promise.resolve({
      internalAdapter: adapter,
      authCookies: { sessionToken: { name: 'better-auth.session_token' } },
      secret: 's3cret',
      sessionConfig: { expiresIn: 100 },
    }),
  },
}))
vi.mock('@/lib/platform-settings', () => ({
  getPlatformSettings: async () => ({}),
  resolveSettings: () => settings(),
}))
vi.mock('@/lib/yunohost-pending-sessions', () => pending)
vi.mock('@/lib/rate-limiter', () => ({ getClientIP: () => '1.2.3.4', ...limiter }))
vi.mock('better-auth/crypto', () => ({
  symmetricDecrypt: async () => 'totp-secret',
  hashPassword: async () => 'hashed',
}))
vi.mock('@better-auth/utils/otp', () => ({ createOTP: () => ({ verify: verifyOtp }) }))
vi.mock('@/lib/invitation-helpers', () => ({
  applyInvitationToUser: (...a: unknown[]) => applyInvitationToUser(...a),
}))

import { GET as finalize } from '@/app/api/auth/yunohost/finalize/route'
import { POST as complete } from '@/app/api/auth/yunohost/complete/route'

const PENDING_ID = '123e4567-e89b-12d3-a456-426614174000'
const ok = { allowed: true, msBeforeNext: 0 }

const callFinalize = (cookie?: string) =>
  finalize(
    new NextRequest('http://localhost/api/auth/yunohost/finalize', {
      headers: cookie ? { cookie } : {},
    }),
  )
const callComplete = (
  body: unknown,
  cookie: string | null = `__Host-yunohost_pending=${PENDING_ID}`,
) =>
  complete(
    new NextRequest('http://localhost/api/auth/yunohost/complete', {
      method: 'POST',
      headers: cookie ? { cookie } : {},
      body: JSON.stringify(body),
    }),
  )
const location = (res: Response) => res.headers.get('location') ?? ''

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  settings.mockReturnValue({ yunohostSsoEnabled: true })
  limiter.checkYunohostFinalizeRateLimit.mockResolvedValue(ok)
  limiter.checkUserLockout.mockResolvedValue(ok)
  limiter.recordAuthFailure.mockResolvedValue(ok)
  getSession.mockResolvedValue({
    user: { id: 'u1', email: 'sso@example.com' },
    session: { createdAt: new Date().toISOString(), token: 'tok' },
  })
  adapter.findUserById.mockResolvedValue({ twoFactorEnabled: true, role: 'viewer' })
  adapter.findAccounts.mockResolvedValue([])
  adapter.createSession.mockResolvedValue({ token: 'new-session' })
  pending.createPendingSession.mockResolvedValue(PENDING_ID)
  pending.getPendingSession.mockResolvedValue({ userId: 'u1' })
  pending.isTotpCodeUsed.mockResolvedValue(false)
  pending.claimTotpCode.mockResolvedValue(true)
  pending.getUserTotpSecret.mockResolvedValue('enc')
  verifyOtp.mockResolvedValue(true)
  payloadMock.find.mockResolvedValue({ docs: [] })
  payloadMock.findByID.mockResolvedValue({ role: 'viewer', email: 'sso@example.com' })
})

describe('GET /api/auth/yunohost/finalize', () => {
  it('redirects rate-limited callers before doing anything else', async () => {
    limiter.checkYunohostFinalizeRateLimit.mockResolvedValue({ allowed: false, msBeforeNext: 1 })
    expect(location(await callFinalize())).toContain('yunohost_error=rate_limited')
    expect(getSession).not.toHaveBeenCalled()
  })

  it('reports a rate-limiter outage as a generic failure', async () => {
    limiter.checkYunohostFinalizeRateLimit.mockResolvedValue({
      allowed: false,
      unavailable: true,
      msBeforeNext: 0,
    })
    expect(location(await callFinalize())).toContain('yunohost_error=sso_failed')
  })

  it('is disabled when the feature flag is off', async () => {
    settings.mockReturnValue({ yunohostSsoEnabled: false })
    expect(location(await callFinalize())).toContain('yunohost_error=disabled')
    expect(getSession).not.toHaveBeenCalled()
  })

  it('requires an OIDC session', async () => {
    getSession.mockResolvedValue(null)
    expect(location(await callFinalize())).toContain('session_missing')
  })

  it('rejects sessions older than 60 seconds', async () => {
    getSession.mockResolvedValue({
      user: { id: 'u1', email: 'sso@example.com' },
      session: { createdAt: new Date(Date.now() - 61_000).toISOString(), token: 'tok' },
    })
    expect(location(await callFinalize())).toContain('session_expired')
    expect(signOut).not.toHaveBeenCalled()
    expect(pending.createPendingSession).not.toHaveBeenCalled()
  })

  it('Branch A: signs out the OIDC session and only sets a pending cookie (no login session)', async () => {
    const res = await callFinalize()
    expect(signOut).toHaveBeenCalled()
    expect(adapter.createSession).not.toHaveBeenCalled()
    expect(location(res)).toContain('/auth/yunohost/2fa')
    const setCookie = res.headers.getSetCookie().join('\n')
    expect(setCookie).toContain(`__Host-yunohost_pending=${PENDING_ID}`)
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/Secure/i)
  })

  it('Branch B: restricts a new user to yunohost_setup in better-auth and Payload', async () => {
    adapter.findUserById.mockResolvedValue({ twoFactorEnabled: false, role: 'viewer' })
    payloadMock.find.mockResolvedValue({ docs: [{ id: 9 }] })
    const res = await callFinalize()
    expect(adapter.updateUser).toHaveBeenCalledWith('u1', { role: 'yunohost_setup' })
    expect(payloadMock.update.mock.calls[0][0].data).toEqual({ role: 'yunohost_setup' })
    expect(location(res)).toContain('/settings/two-factor?setup_required=1')
    expect(res.headers.getSetCookie().join('\n')).toContain('__Host-yunohost_2fa_setup=1')
  })

  it('Branch B: never demotes privileged accounts without 2FA', async () => {
    adapter.findUserById.mockResolvedValue({ twoFactorEnabled: false, role: 'admin' })
    const res = await callFinalize()
    expect(location(res)).toContain('2fa_required')
    expect(adapter.updateUser).not.toHaveBeenCalled()
    expect(adapter.deleteSession).toHaveBeenCalledWith('tok')
  })

  it('Branch B fails closed when the role restriction cannot be applied', async () => {
    adapter.findUserById.mockResolvedValue({ twoFactorEnabled: false, role: 'viewer' })
    adapter.updateUser.mockRejectedValue(new Error('db down'))
    const res = await callFinalize()
    expect(location(res)).toContain('sso_failed')
    expect(adapter.deleteSession).toHaveBeenCalledWith('tok')
    expect(adapter.linkAccount).not.toHaveBeenCalled()
  })

  it('aborts on an invitation email mismatch and expires the invitation cookie', async () => {
    payloadMock.find.mockResolvedValue({
      docs: [
        {
          id: 1,
          email: 'other@example.com',
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        },
      ],
    })
    const res = await callFinalize('__Host-yunohost_invitation=' + 'a'.repeat(64))
    expect(location(res)).toContain('invitation_email_mismatch')
    expect(res.headers.getSetCookie().join('\n')).toMatch(
      /__Host-yunohost_invitation=;.*Max-Age=0/i,
    )
    expect(pending.createPendingSession).not.toHaveBeenCalled()
  })
})

describe('POST /api/auth/yunohost/complete', () => {
  const sessionIssued = () => adapter.createSession.mock.calls.length > 0

  it('is disabled when the feature flag is off', async () => {
    settings.mockReturnValue({ yunohostSsoEnabled: false })
    expect((await callComplete({ code: '123456' })).status).toBe(403)
  })

  it.each([null, '__Host-yunohost_pending=not-a-uuid'])(
    'rejects a missing or malformed pending cookie (%s)',
    async (cookie) => {
      expect((await callComplete({ code: '123456' }, cookie)).status).toBe(401)
      expect(pending.getPendingSession).not.toHaveBeenCalled()
    },
  )

  it('rejects an unknown or expired pending session', async () => {
    pending.getPendingSession.mockResolvedValue(null)
    expect((await callComplete({ code: '123456' })).status).toBe(401)
    expect(sessionIssued()).toBe(false)
  })

  it('returns 429 while locked out and fails closed when the limiter is down', async () => {
    limiter.checkUserLockout.mockResolvedValue({ allowed: false, msBeforeNext: 5000 })
    expect((await callComplete({ code: '123456' })).status).toBe(429)
    limiter.checkUserLockout.mockResolvedValue({
      allowed: false,
      unavailable: true,
      msBeforeNext: 0,
    })
    expect((await callComplete({ code: '123456' })).status).toBe(503)
    expect(sessionIssued()).toBe(false)
  })

  it.each(['12345', 'abcdef', '1234567', ''])('rejects a non 6-digit code (%j)', async (code) => {
    expect((await callComplete({ code })).status).toBe(400)
    expect(verifyOtp).not.toHaveBeenCalled()
  })

  it('rejects a replayed code and records a failure', async () => {
    pending.isTotpCodeUsed.mockResolvedValue(true)
    expect((await callComplete({ code: '123456' })).status).toBe(401)
    expect(limiter.recordAuthFailure).toHaveBeenCalledWith('u1')
    expect(sessionIssued()).toBe(false)
  })

  it('fails closed when the replay store errors', async () => {
    pending.isTotpCodeUsed.mockRejectedValue(new Error('db'))
    expect((await callComplete({ code: '123456' })).status).toBe(503)
    pending.isTotpCodeUsed.mockResolvedValue(false)
    pending.claimTotpCode.mockRejectedValue(new Error('db'))
    expect((await callComplete({ code: '123456' })).status).toBe(503)
    expect(sessionIssued()).toBe(false)
  })

  it('rejects when 2FA is not configured', async () => {
    pending.getUserTotpSecret.mockResolvedValue(null)
    expect((await callComplete({ code: '123456' })).status).toBe(401)
    expect(sessionIssued()).toBe(false)
  })

  it('rejects a wrong code without issuing a session', async () => {
    verifyOtp.mockResolvedValue(false)
    expect((await callComplete({ code: '123456' })).status).toBe(401)
    expect(limiter.recordAuthFailure).toHaveBeenCalledWith('u1')
    expect(pending.claimTotpCode).not.toHaveBeenCalled()
    expect(sessionIssued()).toBe(false)
  })

  it('locks out and drops the pending session after repeated failures', async () => {
    verifyOtp.mockResolvedValue(false)
    limiter.recordAuthFailure.mockResolvedValue({ allowed: false, msBeforeNext: 900_000 })
    const res = await callComplete({ code: '123456' })
    expect(res.status).toBe(429)
    expect(pending.deletePendingSession).toHaveBeenCalledWith(PENDING_ID)
    expect(res.headers.getSetCookie().join('\n')).toMatch(/__Host-yunohost_pending=;/)
    expect(sessionIssued()).toBe(false)
  })

  it('loses the race when another request claimed the code first', async () => {
    pending.claimTotpCode.mockResolvedValue(false)
    expect((await callComplete({ code: '123456' })).status).toBe(401)
    expect(sessionIssued()).toBe(false)
  })

  it('issues a session on a valid code and expires the __Host- cookie with Secure', async () => {
    const res = await callComplete({ code: '123456' })
    expect(res.status).toBe(200)
    expect(adapter.createSession).toHaveBeenCalledWith('u1')
    expect(pending.deletePendingSession).toHaveBeenCalledWith(PENDING_ID)
    expect(limiter.clearAuthFailures).toHaveBeenCalledWith('u1')
    const cookies = res.headers.get('set-cookie') ?? ''
    expect(cookies).toContain('better-auth.session_token=')
    expect(cookies).toContain('__Host-yunohost_pending=; Max-Age=0; Path=/; Secure; HttpOnly')
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('applies a pending invitation but does not block login if it fails', async () => {
    pending.getPendingSession.mockResolvedValue({ userId: 'u1', invitationId: 4 })
    payloadMock.findByID.mockResolvedValue({ id: 4, role: 'viewer', email: 'sso@example.com' })
    applyInvitationToUser.mockResolvedValue({ success: false, error: 'nope' })
    expect((await callComplete({ code: '123456' })).status).toBe(200)
    expect(applyInvitationToUser).toHaveBeenCalled()
  })

  it('only sends sub-admin+ to the dashboard', async () => {
    expect((await (await callComplete({ code: '123456' })).json()).redirect).toBe('/')
    payloadMock.findByID.mockResolvedValue({ role: 'admin', email: 'a@example.com' })
    expect((await (await callComplete({ code: '123456' })).json()).redirect).toBe('/dashboard')
  })
})
