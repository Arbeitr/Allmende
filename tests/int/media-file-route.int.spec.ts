// @vitest-environment node
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import sharp from 'sharp'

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

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), 'media-route-'))
  mkdirSync(path.join(root, 'media'))
  writeFileSync(
    path.join(root, 'media', 'logo.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
  )
  writeFileSync(path.join(root, 'media', 'raw.bin'), Buffer.from([1, 2, 3]))
  const png = await sharp({
    create: { width: 1000, height: 500, channels: 4, background: '#ff0000' },
  })
    .png()
    .toBuffer()
  writeFileSync(path.join(root, 'media', 'photo.png'), png)
  writeFileSync(path.join(root, 'media', 'nocache.png'), png)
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

describe('GET /api/media/file — resizing', () => {
  const cacheDir = () => path.join(root, '.cache', 'media-variants')

  it('returns 403 and does not resize without access', async () => {
    payloadMock.auth.mockResolvedValue({ user: null })
    payloadMock.find.mockResolvedValue({ docs: [{ id: 1, filename: 'photo.png' }] })
    payloadMock.findByID.mockRejectedValue(new Error('Forbidden'))

    const res = await request('photo.png', '?w=640&q=75')
    expect(res.status).toBe(403)
    expect(existsSync(path.join(cacheDir(), 'photo.png'))).toBe(false)
  })

  it.each(['?w=641&q=75', '?w=640&q=80', '?w=640', '?q=75'])('rejects %s with 400', async (q) => {
    grantAccess('photo.png')
    const res = await request('photo.png', q)
    expect(res.status).toBe(400)
  })

  it('serves a resized WebP when accepted', async () => {
    grantAccess('photo.png')
    const res = await request('photo.png', '?w=640&q=75')

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/webp')
    expect(res.headers.get('vary')).toBe('Accept')
    expect(res.headers.get('cache-control')).toBe('private, max-age=3600')
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata()
    expect(meta.width).toBe(640)
    expect(meta.format).toBe('webp')
  })

  it('keeps the original format without WebP support', async () => {
    grantAccess('photo.png')
    const res = await request('photo.png', '?w=256&q=75', 'image/png,*/*')

    expect(res.headers.get('content-type')).toBe('image/png')
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata()
    expect(meta.width).toBe(256)
  })

  it('does not enlarge beyond the original width', async () => {
    grantAccess('photo.png')
    const res = await request('photo.png', '?w=1920&q=75')
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata()
    expect(meta.width).toBe(1000)
  })

  it('serves the second request from the disk cache', async () => {
    grantAccess('photo.png')
    await request('photo.png', '?w=1080&q=75')
    const cached = path.join(cacheDir(), 'photo.png', '1080-75.webp')
    expect(existsSync(cached)).toBe(true)

    writeFileSync(cached, 'sentinel')
    const res = await request('photo.png', '?w=1080&q=75')
    expect(await res.text()).toBe('sentinel')
  })

  it('still serves the variant when the cache cannot be written', async () => {
    mkdirSync(cacheDir(), { recursive: true })
    writeFileSync(path.join(cacheDir(), 'nocache.png'), 'not a directory')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    grantAccess('nocache.png')

    const res = await request('nocache.png', '?w=640&q=75')
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/webp')
  })

  it('passes SVGs through unchanged and sandboxed', async () => {
    grantAccess('logo.svg')
    const res = await request('logo.svg', '?w=640&q=75')

    expect(res.headers.get('content-type')).toBe('image/svg+xml')
    expect(res.headers.get('content-security-policy')).toContain('sandbox')
    expect(await res.text()).toContain('<svg')
  })
})
