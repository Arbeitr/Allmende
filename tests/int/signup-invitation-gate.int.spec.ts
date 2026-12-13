import { describe, it, expect, vi } from 'vitest'

const token = 'a'.repeat(64)
const invitation = {
  email: 'Invited@Example.com',
  isYunohostUser: false,
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
}

async function signUp(body: Record<string, unknown>, docs: unknown[]) {
  vi.resetModules()
  vi.doMock('payload', () => ({ getPayload: async () => ({ find: async () => ({ docs }) }) }))
  vi.doMock('@payload-config', () => ({ default: {} }))
  const { auth } = await import('@/lib/auth')
  const hook = (auth.options as any).hooks.before
  return hook({ path: '/sign-up/email', body, context: {} })
}

describe('sign-up invitation gate', () => {
  it('rejects sign-up without a token', async () => {
    await expect(signUp({ email: 'x@example.com' }, [invitation])).rejects.toThrow()
  })

  it('rejects when no pending invitation matches', async () => {
    await expect(signUp({ email: invitation.email, invitationToken: token }, [])).rejects.toThrow()
  })

  it('rejects an email mismatch', async () => {
    await expect(
      signUp({ email: 'other@example.com', invitationToken: token }, [invitation]),
    ).rejects.toThrow()
  })

  it('rejects expired invitations', async () => {
    const expired = { ...invitation, expiresAt: new Date(Date.now() - 1000).toISOString() }
    await expect(
      signUp({ email: invitation.email, invitationToken: token }, [expired]),
    ).rejects.toThrow()
  })

  it('allows a matching pending invitation (case-insensitive email)', async () => {
    await expect(
      signUp({ email: 'invited@example.com', invitationToken: token, password: 'Abcdefghij12' }, [
        invitation,
      ]),
    ).resolves.not.toThrow()
  })
})
