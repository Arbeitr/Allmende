// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import type { Field, Payload } from 'payload'
import { Users } from '@/collections/Users'
import { findOrCreatePayloadUser } from '@/lib/payload-auth-strategy'

describe('Users.role source of truth', () => {
  const roleField = Users.fields.find((f: Field) => 'name' in f && f.name === 'role') as Extract<
    Field,
    { name: string; type: 'select' }
  >

  it('rejects role edits made through Payload (even by super-admins)', async () => {
    const update = roleField.access?.update
    expect(update).toBeDefined()
    expect(
      await update!({ req: { user: { role: 'admin' } } } as never),
    ).toBe(false)
    expect(roleField.admin?.readOnly).toBe(true)
  })

  it('applies a better-auth role change to Payload on the next request', async () => {
    const stored = { id: 1, email: 'a@b.test', name: 'A', role: 'admin' }
    const payload = {
      find: vi.fn(async () => ({ docs: [stored] })),
      update: vi.fn(async ({ data }: { data: Record<string, string> }) =>
        Object.assign(stored, data),
      ),
    } as unknown as Payload

    const result = await findOrCreatePayloadUser(payload, {
      id: 'ba1',
      email: 'a@b.test',
      name: 'A',
      role: 'viewer',
    } as never)

    expect(result?.role).toBe('viewer')
    expect(stored.role).toBe('viewer')

    const again = await findOrCreatePayloadUser(payload, {
      id: 'ba1',
      email: 'a@b.test',
      name: 'A',
      role: 'viewer',
    } as never)
    expect(again?.role).toBe('viewer')
  })
})
