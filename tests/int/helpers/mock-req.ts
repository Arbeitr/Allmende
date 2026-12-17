import { vi } from 'vitest'
import type { PayloadRequest, Where } from 'payload'

export type MockUser = { id: number; role: string } | null

export const logMock = () => ({
  createLogger: () => ({ error: vi.fn(), info: vi.fn(), warn: vi.fn(), debug: vi.fn() }),
  hashIdentifier: (v: string) => `hash-${v}`,
  getRequestId: () => 'test-request-id',
  runWithRequestId: (_id: string, fn: () => unknown) => fn(),
})

export const PUBLIC_BRAND = { id: 1, slug: 'public-brand' }
export const UNLISTED_BRAND = { id: 2, slug: 'unlisted-brand' }
export const PRIVATE_BRAND = { id: 3, slug: 'private-brand' }

// Fake request: `find` on brands with overrideAccess:false returns the brands the user may see
export function makeReq(user: MockUser, memberOf: number[] = []) {
  const find = vi.fn(
    async ({ where, overrideAccess }: { where?: Where; overrideAccess?: boolean }) => {
      if (overrideAccess === false) {
        if (user?.role === 'yunohost_setup') return { docs: [] }
        const visible: { id: number; slug: string }[] = [PUBLIC_BRAND]
        if (user && user.role !== 'yunohost_setup') visible.push(UNLISTED_BRAND)
        if (user?.role === 'admin' || memberOf.includes(PRIVATE_BRAND.id))
          visible.push(PRIVATE_BRAND)
        return { docs: visible }
      }
      if (where && 'members' in where) return { docs: memberOf.map((id) => ({ id })) }
      return { docs: [] }
    },
  )
  const count = vi.fn(async () => ({ totalDocs: 0 }))
  return { user, context: {}, payload: { find, count } } as unknown as PayloadRequest
}
