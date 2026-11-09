// @vitest-environment node
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

const payloadMock = {
  auth: vi.fn(),
  find: vi.fn(),
  findByID: vi.fn(),
}

vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('payload', () => ({ getPayload: async () => payloadMock }))
vi.mock('@/payload.config', () => ({ default: Promise.resolve({}) }))
vi.mock('@/lib/auth', () => ({ auth: { api: { getSession: vi.fn(async () => null) } } }))

import { GET } from '@/app/api/media/file/[...filename]/route'

let root: string

const request = (filename: string, query = '', accept = 'image/avif,image/webp,*/*') =>
  GET(
    new Request(`http://localhost/api/media/file/${filename}${query}`, {
      headers: { accept },
    }) as never,
    { params: Promise.resolve({ filename: [filename] }) },
  )

const grantAccess = (filename: string) => {
  payloadMock.find.mockResolvedValue({ docs: [{ id: 1, filename }] })
  payloadMock.findByID.mockResolvedValue({ id: 1, filename })
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), 'media-route-'))
  mkdirSync(path.join(root, 'media'))
  writeFileSync(
    path.join(root, 'media', 'logo.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
  )
  writeFileSync(path.join(root, 'media', 'raw.bin'), Buffer.from([1, 2, 3]))
  vi.spyOn(process, 'cwd').mockReturnValue(root)
})

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

beforeEach(() => {
  vi.clearAllMocks()
  payloadMock.auth.mockResolvedValue({ user: { id: 7, role: 'creator' } })
})

describe('GET /api/media/file — security headers', () => {
  it('sandboxes SVG responses', async () => {
    grantAccess('logo.svg')
    const res = await request('logo.svg')

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/svg+xml')
    expect(res.headers.get('content-security-policy')).toContain('sandbox')
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('does not sandbox non-SVG responses but still sets nosniff', async () => {
    grantAccess('raw.bin')
    const res = await request('raw.bin')

    expect(res.status).toBe(200)
    expect(res.headers.get('content-security-policy')).toBeNull()
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('returns 403 without access', async () => {
    payloadMock.auth.mockResolvedValue({ user: null })
    payloadMock.find.mockResolvedValue({ docs: [{ id: 1, filename: 'logo.svg' }] })
    payloadMock.findByID.mockRejectedValue(new Error('Forbidden'))

    const res = await request('logo.svg')
    expect(res.status).toBe(403)
  })
})
