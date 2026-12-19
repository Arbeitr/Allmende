// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { generateInvitationToken, hashInvitationToken } from '@/lib/invitation-token'

const query = vi.fn()
const rateLimit = vi.fn()
const find = vi.fn()

vi.mock('pg', () => ({ Pool: class { query = query } }))
vi.mock('payload', () => ({ getPayload: async () => ({ find, update: vi.fn(), create: vi.fn() }) }))
vi.mock('@payload-config', () => ({ default: Promise.resolve({}) }))
vi.mock('@/lib/auth', () => ({ generateAndSyncEmergencyCredentials: vi.fn() }))
vi.mock('@/lib/rate-limiter', () => ({ checkAuthRateLimits: rateLimit }))
vi.mock('@/lib/payload-auth-strategy', () => ({
  findOrCreatePayloadUser: async () => ({ id: 1 }),
}))

const token = 'a'.repeat(64)
const post = async () => {
  const { POST } = await import('@/app/api/invitations/accept/route')
  return POST(
    new Request('http://localhost/api/invitations/accept', {
      method: 'POST',
      body: JSON.stringify({ token, email: 'a@b.test' }),
    }),
  )
}

describe('invitation tokens', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    rateLimit.mockResolvedValue(null)
  })

  it('stores only a hash that matches the emailed token', () => {
    const { token: raw, tokenHash } = generateInvitationToken()
    expect(tokenHash).not.toBe(raw)
    expect(hashInvitationToken(raw)).toBe(tokenHash)
  })

  it('accept returns 429 when rate limited without touching the database', async () => {
    rateLimit.mockResolvedValue(new Response('{}', { status: 429 }))
    expect((await post()).status).toBe(429)
    expect(find).not.toHaveBeenCalled()
  })

  it('accept looks up by token hash, never the raw token', async () => {
    find.mockResolvedValue({ docs: [] })
    await post()
    expect(JSON.stringify(find.mock.calls[0][0])).toContain(hashInvitationToken(token))
    expect(JSON.stringify(find.mock.calls[0][0])).not.toContain(`"equals":"${token}"`)
  })

  it('accept refuses accounts that predate the invitation', async () => {
    find.mockResolvedValue({
      docs: [
        {
          id: 1,
          email: 'a@b.test',
          role: 'viewer',
          expiresAt: new Date(Date.now() + 1e6).toISOString(),
          createdAt: new Date().toISOString(),
        },
      ],
    })
    query.mockResolvedValue({
      rows: [{ id: 'u1', email: 'a@b.test', name: null, createdAt: new Date(0) }],
    })
    expect((await post()).status).toBe(403)
  })
})
