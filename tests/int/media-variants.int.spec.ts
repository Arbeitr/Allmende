// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, utimesSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { deleteVariantsFor, getVariantCacheDir, sweepVariantCache } from '@/lib/media-variants'

const DAY = 24 * 60 * 60 * 1000
let root: string

const writeVariant = (filename: string, variant: string, bytes: number, ageMs = 0) => {
  const dir = path.join(getVariantCacheDir(), filename)
  mkdirSync(dir, { recursive: true })
  const file = path.join(dir, variant)
  writeFileSync(file, Buffer.alloc(bytes))
  const t = new Date(Date.now() - ageMs)
  utimesSync(file, t, t)
  return file
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'media-variants-'))
  vi.spyOn(process, 'cwd').mockReturnValue(root)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  rmSync(root, { recursive: true, force: true })
})

describe('deleteVariantsFor', () => {
  it('removes the variant directories of the given filenames', async () => {
    writeVariant('a.png', '640-75.webp', 10)
    writeVariant('a-300x300.png', '256-75.webp', 10)
    writeVariant('b.png', '640-75.webp', 10)

    await deleteVariantsFor(['a.png', 'a-300x300.png', null, undefined])

    expect(existsSync(path.join(getVariantCacheDir(), 'a.png'))).toBe(false)
    expect(existsSync(path.join(getVariantCacheDir(), 'a-300x300.png'))).toBe(false)
    expect(existsSync(path.join(getVariantCacheDir(), 'b.png'))).toBe(true)
  })

  it('ignores names that would escape the cache directory', async () => {
    writeVariant('b.png', '640-75.webp', 10)

    await deleteVariantsFor(['..', '.', '../media-variants', 'x/../b.png'])

    expect(existsSync(path.join(getVariantCacheDir(), 'b.png'))).toBe(true)
  })
})

describe('sweepVariantCache', () => {
  it('removes variants unused for more than 30 days', async () => {
    const stale = writeVariant('old.png', '640-75.webp', 10, 31 * DAY)
    const fresh = writeVariant('new.png', '640-75.webp', 10, 1 * DAY)

    const result = await sweepVariantCache()

    expect(result.removedFiles).toBe(1)
    expect(existsSync(stale)).toBe(false)
    expect(existsSync(path.join(getVariantCacheDir(), 'old.png'))).toBe(false)
    expect(existsSync(fresh)).toBe(true)
  })

  it('evicts least recently used variants until under the size cap', async () => {
    vi.stubEnv('MEDIA_VARIANT_CACHE_MAX_MB', String(1500 / 1024 / 1024))
    const oldest = writeVariant('a.png', '640-75.webp', 1000, 3 * DAY)
    const middle = writeVariant('b.png', '640-75.webp', 1000, 2 * DAY)
    const newest = writeVariant('c.png', '640-75.webp', 1000, 1 * DAY)

    const result = await sweepVariantCache()

    expect(existsSync(oldest)).toBe(false)
    expect(existsSync(middle)).toBe(false)
    expect(existsSync(newest)).toBe(true)
    expect(result.remainingBytes).toBe(1000)
  })

  it('deletes nothing in dry-run mode', async () => {
    const stale = writeVariant('old.png', '640-75.webp', 10, 31 * DAY)

    const result = await sweepVariantCache({ dryRun: true })

    expect(result.removedFiles).toBe(1)
    expect(existsSync(stale)).toBe(true)
  })

  it('handles a missing cache directory', async () => {
    await expect(sweepVariantCache()).resolves.toEqual({
      removedFiles: 0,
      removedBytes: 0,
      remainingBytes: 0,
    })
  })
})
