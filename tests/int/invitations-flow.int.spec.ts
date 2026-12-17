// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { logMock } from './helpers/mock-req'
import { hashInvitationToken } from '@/lib/invitation-token'

const payloadMock = { auth: vi.fn(), find: vi.fn(), findByID: vi.fn(), update: vi.fn() }
const rateLimit = vi.fn()
const poolQuery = vi.fn()
const applyInvitationToUser = vi.fn()
const findOrCreatePayloadUser = vi.fn()

vi.mock('@/lib/logger', () => logMock())
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('payload', () => ({ getPayload: async () => payloadMock }))
vi.mock('@payload-config', () => ({ default: Promise.resolve({}) }))
vi.mock('pg', () => ({
  Pool: class {
    query = poolQuery
  },
}))
vi.mock('@/lib/rate-limiter', () => ({ checkAuthRateLimits: (...a: unknown[]) => rateLimit(...a) }))
vi.mock('@/lib/invitation-helpers', () => ({
  applyInvitationToUser: (...a: unknown[]) => applyInvitationToUser(...a),
}))
vi.mock('@/lib/payload-auth-strategy', () => ({
  findOrCreatePayloadUser: (...a: unknown[]) => findOrCreatePayloadUser(...a),
}))
vi.mock('@/lib/auth', () => ({ generateAndSyncEmergencyCredentials: vi.fn() }))

import { GET as validate } from '@/app/api/invitations/validate/route'
import { POST as accept } from '@/app/api/invitations/accept/route'
import { POST as revoke } from '@/app/api/invitations/[id]/revoke/route'

const token = 'a'.repeat(64)
const future = () => new Date(Date.now() + 60_000).toISOString()
const past = () => new Date(Date.now() - 60_000).toISOString()
const invitation = (over: Record<string, unknown> = {}) => ({
  id: 7,
  email: 'invitee@example.com',
  role: 'creator',
  status: 'pending',
  isYunohostUser: false,
  createdAt: new Date(Date.now() - 120_000).toISOString(),
  expiresAt: future(),
  ...over,
})

const getValidate = (t: string | null = token) =>
  validate(new Request(`http://localhost/api/invitations/validate${t ? `?token=${t}` : ''}`))
const postAccept = (body: unknown) =>
  accept(
    new Request('http://localhost/api/invitations/accept', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  )
const postRevoke = (id = '7') =>
  revoke(new Request('http://localhost/x', { method: 'POST' }), {
    params: Promise.resolve({ id }),
  })

beforeEach(() => {
  vi.resetAllMocks()
  rateLimit.mockResolvedValue(null)
  applyInvitationToUser.mockResolvedValue({ success: true })
  findOrCreatePayloadUser.mockResolvedValue({ id: 1 })
})

describe('GET /api/invitations/validate', () => {
  it('returns the rate-limit response without touching the DB', async () => {
    rateLimit.mockResolvedValue(new Response(null, { status: 429 }))
    expect((await getValidate()).status).toBe(429)
    expect(payloadMock.find).not.toHaveBeenCalled()
  })

  it.each([null, 'short'])('rejects a malformed token (%s)', async (t) => {
    expect((await getValidate(t)).status).toBe(400)
  })

  it('looks up by token hash, never the raw token', async () => {
    payloadMock.find.mockResolvedValue({ docs: [invitation()] })
    expect((await getValidate()).status).toBe(200)
    const where = JSON.stringify(payloadMock.find.mock.calls[0][0].where)
    expect(where).toContain(hashInvitationToken(token))
    expect(where).not.toContain(token)
    expect(where).toContain('pending')
  })

  it('404s for unknown, revoked or accepted tokens (not pending)', async () => {
    payloadMock.find.mockResolvedValue({ docs: [] })
    expect((await getValidate()).status).toBe(404)
  })

  it('410s and marks expired invitations', async () => {
    payloadMock.find.mockResolvedValue({ docs: [invitation({ expiresAt: past() })] })
    expect((await getValidate()).status).toBe(410)
    expect(payloadMock.update.mock.calls[0][0].data).toEqual({ status: 'expired' })
  })

  it('does not leak the token hash or inviter', async () => {
    payloadMock.find.mockResolvedValue({
      docs: [invitation({ tokenHash: 'secret', invitedBy: 3 })],
    })
    const body = await (await getValidate()).json()
    expect(body).not.toHaveProperty('tokenHash')
    expect(body).not.toHaveProperty('invitedBy')
  })
})

describe('POST /api/invitations/accept', () => {
  const body = { token, email: 'invitee@example.com' }
  const userRow = (createdAt = new Date().toISOString()) => ({
    rows: [{ id: 'ba1', email: body.email, name: null, createdAt }],
  })

  it('rejects an invalid body', async () => {
    expect((await postAccept({ token: 'x', email: 'nope' })).status).toBe(400)
  })

  it('404s for unknown tokens and unmatched accepted emails', async () => {
    payloadMock.find.mockResolvedValue({ docs: [] })
    expect((await postAccept(body)).status).toBe(404)
  })

  it('is idempotent only for the same email after acceptance', async () => {
    payloadMock.find
      .mockResolvedValueOnce({ docs: [] })
      .mockResolvedValueOnce({ docs: [invitation({ status: 'accepted' })] })
    expect((await postAccept(body)).status).toBe(200)

    payloadMock.find
      .mockResolvedValueOnce({ docs: [] })
      .mockResolvedValueOnce({ docs: [invitation({ status: 'accepted' })] })
    expect((await postAccept({ ...body, email: 'other@example.com' })).status).toBe(404)
    expect(applyInvitationToUser).not.toHaveBeenCalled()
  })

  it('rejects SSO invitations', async () => {
    payloadMock.find.mockResolvedValue({ docs: [invitation({ isYunohostUser: true })] })
    expect((await postAccept(body)).status).toBe(400)
    expect(applyInvitationToUser).not.toHaveBeenCalled()
  })

  it('403s on email mismatch', async () => {
    payloadMock.find.mockResolvedValue({ docs: [invitation({ email: 'someone@else.com' })] })
    expect((await postAccept(body)).status).toBe(403)
    expect(applyInvitationToUser).not.toHaveBeenCalled()
  })

  it('410s on expiry and does not apply', async () => {
    payloadMock.find.mockResolvedValue({ docs: [invitation({ expiresAt: past() })] })
    expect((await postAccept(body)).status).toBe(410)
    expect(applyInvitationToUser).not.toHaveBeenCalled()
  })

  it('refuses accounts that predate the invitation', async () => {
    payloadMock.find.mockResolvedValue({ docs: [invitation()] })
    poolQuery.mockResolvedValue(userRow(new Date(Date.now() - 3_600_000).toISOString()))
    expect((await postAccept(body)).status).toBe(403)
    expect(applyInvitationToUser).not.toHaveBeenCalled()
  })

  it('applies the invitation bound to the registered user id', async () => {
    payloadMock.find.mockResolvedValue({ docs: [invitation()] })
    poolQuery.mockResolvedValue(userRow())
    expect((await postAccept(body)).status).toBe(200)
    expect(applyInvitationToUser.mock.calls[0][2]).toBe('ba1')
  })

  it('surfaces a lost claim (reuse race) as an error, not success', async () => {
    payloadMock.find.mockResolvedValue({ docs: [invitation()] })
    poolQuery.mockResolvedValue(userRow())
    applyInvitationToUser.mockResolvedValue({ success: false, error: 'Invitation is not pending' })
    expect((await postAccept(body)).status).toBe(500)
  })
})

describe('invitation admin routes', () => {
  it.each([null, { id: 1, role: 'sub-admin' }, { id: 2, role: 'creator' }])(
    'revoke is super-admin only (%j)',
    async (user) => {
      payloadMock.auth.mockResolvedValue({ user })
      expect((await postRevoke()).status).toBe(403)
      expect(payloadMock.update).not.toHaveBeenCalled()
    },
  )

  it('super-admin can revoke a pending invitation', async () => {
    payloadMock.auth.mockResolvedValue({ user: { id: 1, role: 'admin' } })
    payloadMock.findByID.mockResolvedValue(invitation())
    expect((await postRevoke()).status).toBe(200)
    expect(payloadMock.update.mock.calls[0][0].data).toEqual({ status: 'revoked' })
  })

  it('cannot revoke an accepted invitation', async () => {
    payloadMock.auth.mockResolvedValue({ user: { id: 1, role: 'admin' } })
    payloadMock.findByID.mockResolvedValue(invitation({ status: 'accepted' }))
    expect((await postRevoke()).status).toBe(409)
    expect(payloadMock.update).not.toHaveBeenCalled()
  })
})
