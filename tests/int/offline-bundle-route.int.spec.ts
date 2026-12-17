import { describe, it, expect, vi, beforeEach } from 'vitest'

const payloadMock = { auth: vi.fn(), find: vi.fn() }

vi.mock('payload', () => ({ getPayload: async () => payloadMock }))
vi.mock('@/payload.config', () => ({ default: Promise.resolve({}) }))

import { GET } from '@/app/api/offline-bundle/route'

const req = (slug: string) =>
  new Request(`http://localhost/api/offline-bundle?brand=${slug}`, {
    headers: { 'x-real-ip': '1.2.3.4' },
  })

describe('GET /api/offline-bundle', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    payloadMock.auth.mockResolvedValue({ user: { id: 1 } })
    payloadMock.find.mockImplementation(async ({ collection }: { collection: string }) =>
      collection === 'brands'
        ? { docs: [{ id: 5 }], totalDocs: 1 }
        : { docs: [], totalDocs: 150 },
    )
  })

  it('fetches collections without a page limit and reports totals', async () => {
    const res = await GET(req('truncate-check'))
    const body = await res.json()

    expect(body.totalDocs.colorPalettes).toBe(150)
    const collectionCalls = payloadMock.find.mock.calls
      .map((c) => c[0])
      .filter((a) => a.collection !== 'brands')
    expect(collectionCalls).toHaveLength(7)
    collectionCalls.forEach((a) => expect(a.pagination).toBe(false))
  })

  it('serves repeated requests from cache and rate-limits after 20 requests', async () => {
    await GET(req('cache-check'))
    const callsAfterFirst = payloadMock.find.mock.calls.length
    await GET(req('cache-check'))
    expect(payloadMock.find.mock.calls.length).toBe(callsAfterFirst)

    let status = 200
    for (let i = 0; i < 25 && status === 200; i++) status = (await GET(req('cache-check'))).status
    expect(status).toBe(429)
  })
})
