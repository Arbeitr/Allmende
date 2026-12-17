import { describe, it, expect, vi, beforeEach } from 'vitest'

const payloadMock = {
  auth: vi.fn(),
  findByID: vi.fn(),
  create: vi.fn(),
  find: vi.fn(),
  count: vi.fn(),
}

vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('payload', () => ({ getPayload: async () => payloadMock }))
vi.mock('@/payload.config', () => ({ default: Promise.resolve({}) }))

import { POST, GET } from '@/app/api/user-creations/route'

const user = { id: 7, role: 'user' }

const postRequest = (body: unknown) =>
  new Request('http://localhost/api/user-creations', {
    method: 'POST',
    body: JSON.stringify(body),
  })

const validBody = { name: 'My creation', template: 42, canvasData: { objects: [] } }

describe('POST /api/user-creations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    payloadMock.auth.mockResolvedValue({ user })
    payloadMock.count.mockResolvedValue({ totalDocs: 0 })
  })

  it('returns 401 when unauthenticated', async () => {
    payloadMock.auth.mockResolvedValue({ user: null })
    const res = await POST(postRequest(validBody))
    expect(res.status).toBe(401)
  })

  it('returns 413 when the body exceeds the size limit', async () => {
    const big = { ...validBody, canvasData: { blob: 'x'.repeat(5 * 1024 * 1024) } }
    const res = await POST(postRequest(big))
    expect(res.status).toBe(413)
    expect(payloadMock.create).not.toHaveBeenCalled()
  })

  it('returns 403 when the per-user creation quota is reached', async () => {
    payloadMock.findByID.mockResolvedValue({ id: 42 })
    payloadMock.count.mockResolvedValue({ totalDocs: 500 })
    const res = await POST(postRequest(validBody))
    expect(res.status).toBe(403)
    expect(payloadMock.create).not.toHaveBeenCalled()
  })

  it('returns 404 and creates nothing when the template is not readable', async () => {
    payloadMock.findByID.mockRejectedValue(Object.assign(new Error('Not Found'), { status: 404 }))

    const res = await POST(postRequest(validBody))

    expect(res.status).toBe(404)
    expect(payloadMock.create).not.toHaveBeenCalled()
    expect(payloadMock.findByID).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'templates',
        id: 42,
        user,
        overrideAccess: false,
        depth: 0,
      }),
    )
  })

  it('returns 500 for unexpected template lookup errors', async () => {
    payloadMock.findByID.mockRejectedValue(new Error('db down'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await POST(postRequest(validBody))

    expect(res.status).toBe(500)
    expect(payloadMock.create).not.toHaveBeenCalled()
  })

  it('creates with depth 0 and enforced access when the template is readable', async () => {
    payloadMock.findByID.mockResolvedValue({ id: 42 })
    payloadMock.create.mockResolvedValue({ id: 1, template: 42 })

    const res = await POST(postRequest(validBody))

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ doc: { id: 1, template: 42 } })
    expect(payloadMock.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'user-creations',
        user,
        overrideAccess: false,
        depth: 0,
      }),
    )
  })
})

describe('GET /api/user-creations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    payloadMock.auth.mockResolvedValue({ user: { id: 8, role: 'user' } })
  })

  it('queries with the user and enforced access', async () => {
    payloadMock.find.mockResolvedValue({ docs: [] })

    const res = await GET(new Request('http://localhost/api/user-creations'))

    expect(res.status).toBe(200)
    expect(payloadMock.find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'user-creations',
        user: { id: 8, role: 'user' },
        overrideAccess: false,
      }),
    )
  })
})
