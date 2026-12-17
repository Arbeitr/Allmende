// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { logMock } from './helpers/mock-req'

const payloadMock = vi.hoisted(() => ({
  auth: vi.fn(),
  find: vi.fn(),
  findByID: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@/lib/logger', () => logMock())
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('payload', () => ({ getPayload: async () => payloadMock }))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@/payload.config', () => ({ default: Promise.resolve({}) }))

import { GET as exportBrand } from '@/app/api/brands/[id]/export/route'
import { POST as createTemplate } from '@/app/api/v1/templates/route'
import {
  GET as getTemplate,
  PATCH as patchTemplate,
  DELETE as deleteTemplate,
} from '@/app/api/v1/templates/[id]/route'
import { POST as publishTemplate } from '@/app/api/v1/templates/[id]/publish/route'
import { GET as offlineBundle } from '@/app/api/offline-bundle/route'

const params = { params: Promise.resolve({ id: '5' }) }
const nreq = (method = 'GET', body?: unknown) =>
  new NextRequest('http://localhost/api/x', {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

const as = (role: string | null, id = 1) =>
  payloadMock.auth.mockResolvedValue({ user: role ? { id, role } : null })

beforeEach(() => {
  vi.resetAllMocks()
  payloadMock.find.mockResolvedValue({ docs: [], totalDocs: 0 })
})

describe('GET /api/brands/[id]/export', () => {
  it.each([null, 'creator', 'viewer', 'yunohost_setup'])(
    'is forbidden for %s and reads nothing',
    async (role) => {
      as(role)
      expect((await exportBrand(nreq(), params)).status).toBe(403)
      expect(payloadMock.findByID).not.toHaveBeenCalled()
      expect(payloadMock.find).not.toHaveBeenCalled()
    },
  )

  it('runs every read as the user with access control enforced', async () => {
    as('sub-admin')
    payloadMock.findByID.mockResolvedValue({ id: 5, slug: 'b' })
    const res = await exportBrand(nreq(), params)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('application/zip')
    const calls = [...payloadMock.findByID.mock.calls, ...payloadMock.find.mock.calls].map(
      (c) => c[0],
    )
    expect(calls.length).toBeGreaterThan(5)
    for (const c of calls) {
      expect(c.overrideAccess).toBe(false)
      expect(c.user).toEqual({ id: 1, role: 'sub-admin' })
    }
  })

  it('does not export a brand the user cannot read', async () => {
    as('sub-admin')
    payloadMock.findByID.mockRejectedValue(Object.assign(new Error('Forbidden'), { status: 403 }))
    const res = await exportBrand(nreq(), params)
    expect(res.status).toBe(500)
    expect(res.headers.get('content-type')).not.toBe('application/zip')
    expect(payloadMock.find).not.toHaveBeenCalled()
  })
})

describe('POST /api/v1/templates', () => {
  const valid = { name: 'T', brandId: 2 }

  it('requires authentication', async () => {
    as(null)
    expect((await createTemplate(nreq('POST', valid))).status).toBe(401)
  })

  it.each(['viewer', 'yunohost_setup'])('forbids %s', async (role) => {
    as(role)
    expect((await createTemplate(nreq('POST', valid))).status).toBe(403)
    expect(payloadMock.create).not.toHaveBeenCalled()
  })

  it('validates the body', async () => {
    as('creator')
    expect((await createTemplate(nreq('POST', { name: '' }))).status).toBe(400)
    expect(payloadMock.create).not.toHaveBeenCalled()
  })

  it.each(['admin', 'sub-admin', 'creator'])(
    'creates a draft as %s with access control enforced',
    async (role) => {
      as(role)
      payloadMock.create.mockResolvedValue({ id: 1 })
      expect((await createTemplate(nreq('POST', { ...valid, status: 'published' }))).status).toBe(
        201,
      )
      const args = payloadMock.create.mock.calls[0][0]
      expect(args.overrideAccess).toBe(false)
      expect(args.data.status).toBe('draft')
      expect(args.user.role).toBe(role)
    },
  )

  it('maps a Payload access/quota denial to 403', async () => {
    as('creator')
    payloadMock.create.mockRejectedValue(Object.assign(new Error('no'), { status: 403 }))
    expect((await createTemplate(nreq('POST', valid))).status).toBe(403)
  })
})

describe('/api/v1/templates/[id]', () => {
  it('GET requires authentication and reads with access control', async () => {
    as(null)
    expect((await getTemplate(nreq(), params)).status).toBe(401)
    as('viewer')
    payloadMock.findByID.mockResolvedValue({ id: 5 })
    expect((await getTemplate(nreq(), params)).status).toBe(200)
    expect(payloadMock.findByID.mock.calls[0][0].overrideAccess).toBe(false)
  })

  it.each(['viewer', 'yunohost_setup'])('PATCH forbids %s', async (role) => {
    as(role)
    expect((await patchTemplate(nreq('PATCH', { name: 'x' }), params)).status).toBe(403)
    expect(payloadMock.update).not.toHaveBeenCalled()
  })

  it('PATCH: creators can only edit their own templates', async () => {
    as('creator', 1)
    payloadMock.findByID.mockResolvedValue({ createdBy: 99 })
    expect((await patchTemplate(nreq('PATCH', { name: 'x' }), params)).status).toBe(403)
    expect(payloadMock.update).not.toHaveBeenCalled()

    payloadMock.findByID.mockResolvedValue({ createdBy: 1 })
    payloadMock.update.mockResolvedValue({ id: 5 })
    expect((await patchTemplate(nreq('PATCH', { name: 'x' }), params)).status).toBe(200)
    expect(payloadMock.update.mock.calls[0][0].overrideAccess).toBe(false)
  })

  it('PATCH: a template the user cannot read looks like 404', async () => {
    as('creator')
    payloadMock.findByID.mockResolvedValue(null)
    expect((await patchTemplate(nreq('PATCH', { name: 'x' }), params)).status).toBe(404)
  })

  it('PATCH: sub-admin may edit others’ templates; invalid bodies are rejected', async () => {
    as('sub-admin')
    payloadMock.findByID.mockResolvedValue({ createdBy: 99 })
    expect((await patchTemplate(nreq('PATCH', { name: '' }), params)).status).toBe(400)
    payloadMock.update.mockResolvedValue({ id: 5 })
    expect((await patchTemplate(nreq('PATCH', { name: 'ok' }), params)).status).toBe(200)
  })

  it.each([null, 'sub-admin', 'creator', 'viewer'])(
    'DELETE is super-admin only (%s)',
    async (role) => {
      as(role)
      expect((await deleteTemplate(nreq('DELETE'), params)).status).toBe(role ? 403 : 401)
      expect(payloadMock.delete).not.toHaveBeenCalled()
    },
  )

  it('DELETE works for super-admin', async () => {
    as('admin')
    expect((await deleteTemplate(nreq('DELETE'), params)).status).toBe(200)
    expect(payloadMock.delete).toHaveBeenCalled()
  })

  it.each(['viewer', 'yunohost_setup'])('publish forbids %s', async (role) => {
    as(role)
    expect((await publishTemplate(nreq('POST'), params)).status).toBe(403)
    expect(payloadMock.update).not.toHaveBeenCalled()
  })

  it('publish refuses empty canvases and 404s for unreadable templates', async () => {
    as('creator')
    payloadMock.findByID.mockResolvedValue(null)
    expect((await publishTemplate(nreq('POST'), params)).status).toBe(404)
    payloadMock.findByID.mockResolvedValue({ id: 5, canvasData: {} })
    expect((await publishTemplate(nreq('POST'), params)).status).toBe(400)
    expect(payloadMock.update).not.toHaveBeenCalled()
  })

  it('publish updates with access control enforced', async () => {
    as('creator')
    payloadMock.findByID.mockResolvedValue({ id: 5, canvasData: { objects: [1] } })
    payloadMock.update.mockResolvedValue({ id: 5, status: 'published' })
    expect((await publishTemplate(nreq('POST'), params)).status).toBe(200)
    expect(payloadMock.update.mock.calls[0][0]).toMatchObject({ overrideAccess: false })
  })
})

describe('GET /api/offline-bundle authorization', () => {
  const get = (slug: string, ip: string) =>
    offlineBundle(
      new Request(`http://localhost/api/offline-bundle?brand=${slug}`, {
        headers: { 'x-real-ip': ip },
      }),
    )

  it('requires a brand slug', async () => {
    as('viewer')
    expect((await offlineBundle(new Request('http://localhost/api/offline-bundle'))).status).toBe(
      400,
    )
  })

  it('treats a brand hidden from the user as not found and fetches nothing else', async () => {
    as('viewer', 42)
    const res = await get('hidden-brand', '9.9.9.1')
    expect(res.status).toBe(404)
    expect(payloadMock.find).toHaveBeenCalledTimes(1)
    expect(payloadMock.find.mock.calls[0][0]).toMatchObject({
      collection: 'brands',
      overrideAccess: false,
      user: { id: 42, role: 'viewer' },
    })
  })

  it('runs every collection query as the requesting user (anonymous included)', async () => {
    as(null)
    payloadMock.find.mockImplementation(async ({ collection }: { collection: string }) =>
      collection === 'brands' ? { docs: [{ id: 5 }] } : { docs: [], totalDocs: 0 },
    )
    expect((await get('public-brand', '9.9.9.2')).status).toBe(200)
    for (const [args] of payloadMock.find.mock.calls) {
      expect(args.overrideAccess).toBe(false)
      expect(args.user).toBeNull()
    }
  })

  it('never serves one user’s cached bundle to another', async () => {
    payloadMock.find.mockImplementation(async ({ collection }: { collection: string }) =>
      collection === 'brands' ? { docs: [{ id: 5 }] } : { docs: [], totalDocs: 0 },
    )
    as('creator', 100)
    await get('shared-brand', '9.9.9.3')
    const callsAfterFirst = payloadMock.find.mock.calls.length

    as('viewer', 200)
    await get('shared-brand', '9.9.9.3')
    expect(payloadMock.find.mock.calls.length).toBeGreaterThan(callsAfterFirst)
  })
})
