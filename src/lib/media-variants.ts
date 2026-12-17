import { randomUUID } from 'crypto'
import { mkdir, readFile, readdir, rename, rm, rmdir, stat, utimes, writeFile } from 'fs/promises'
import path from 'path'
import sharp from 'sharp'
import { IMAGE_QUALITY, IMAGE_WIDTHS } from './image-widths.mjs'

import { createLogger } from '@/lib/logger'

const log = createLogger('media-variants')

export const RESIZABLE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])

const MAX_INPUT_PIXELS = 50_000_000
const RESIZE_TIMEOUT_SECONDS = 20
const UNUSED_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000
const STALE_TMP_AGE_MS = 60 * 60 * 1000
const SWEEP_PROBABILITY = 0.02
const DEFAULT_MAX_CACHE_MB = 1024

const inflight = new Map<string, Promise<Buffer>>()
let sweeping = false

export function getVariantCacheDir(): string {
  return path.join(process.cwd(), '.cache', 'media-variants')
}

function isSafeFilename(name: string): boolean {
  return name !== '.' && name !== '..' && path.basename(name) === name
}

function maxCacheBytes(): number {
  const mb = Number(process.env.MEDIA_VARIANT_CACHE_MAX_MB)
  return (Number.isFinite(mb) && mb > 0 ? mb : DEFAULT_MAX_CACHE_MB) * 1024 * 1024
}

/** `width: null` = serve the original; `ok: false` = reject with 400. */
export function parseVariantParams(
  params: URLSearchParams,
): { ok: true; width: number | null } | { ok: false } {
  const w = params.get('w')
  const q = params.get('q')
  if (w === null && q === null) return { ok: true, width: null }
  const width = Number(w)
  if (!IMAGE_WIDTHS.includes(width) || Number(q) !== IMAGE_QUALITY) return { ok: false }
  return { ok: true, width }
}

type OutputFormat = 'webp' | 'png' | 'jpeg'

const FORMAT_FOR_MIME: Record<string, OutputFormat> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
}

async function resize(sourcePath: string, width: number, format: OutputFormat): Promise<Buffer> {
  const pipeline = sharp(sourcePath, { limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .timeout({ seconds: RESIZE_TIMEOUT_SECONDS })
  // PNG "quality" would force palette quantization, which degrades logos.
  if (format === 'png') return pipeline.png().toBuffer()
  if (format === 'jpeg') return pipeline.jpeg({ quality: IMAGE_QUALITY }).toBuffer()
  return pipeline.webp({ quality: IMAGE_QUALITY }).toBuffer()
}

async function writeAtomic(filePath: string, data: Buffer): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true })
  const tmp = `${filePath}.${randomUUID()}.tmp`
  try {
    await writeFile(tmp, data)
    await rename(tmp, filePath)
  } catch (error) {
    await rm(tmp, { force: true }).catch(() => {})
    throw error
  }
}

export async function getVariant(opts: {
  sourcePath: string
  filename: string
  width: number
  mimeType: string
  acceptsWebp: boolean
}): Promise<{ buffer: Buffer; contentType: string }> {
  if (!isSafeFilename(opts.filename)) throw new Error('Invalid filename')
  const format: OutputFormat = opts.acceptsWebp ? 'webp' : FORMAT_FOR_MIME[opts.mimeType]
  const contentType = `image/${format}`
  const ext = format === 'jpeg' ? 'jpg' : format
  const cachePath = path.join(
    getVariantCacheDir(),
    opts.filename,
    `${opts.width}-${IMAGE_QUALITY}.${ext}`,
  )

  try {
    const cached = await readFile(cachePath)
    const now = new Date()
    utimes(cachePath, now, now).catch(() => {})
    return { buffer: cached, contentType }
  } catch {
    // Cache miss or unreadable cache — fall through to resizing.
  }

  let pending = inflight.get(cachePath)
  if (!pending) {
    pending = resize(opts.sourcePath, opts.width, format)
      .then(async (buffer) => {
        try {
          await writeAtomic(cachePath, buffer)
          maybeSweep()
        } catch (error) {
          log.warn({ err: error }, 'Media variant cache write failed')
        }
        return buffer
      })
      .finally(() => inflight.delete(cachePath))
    inflight.set(cachePath, pending)
  }

  return { buffer: await pending, contentType }
}

interface CacheEntry {
  filePath: string
  size: number
  mtimeMs: number
}

async function listEntries(cacheDir: string): Promise<{ dirs: string[]; files: CacheEntry[] }> {
  const dirs: string[] = []
  const files: CacheEntry[] = []
  let names: string[]
  try {
    names = await readdir(cacheDir)
  } catch {
    return { dirs, files }
  }
  for (const name of names) {
    const dir = path.join(cacheDir, name)
    let children: string[]
    try {
      children = await readdir(dir)
    } catch {
      continue
    }
    dirs.push(dir)
    for (const child of children) {
      const filePath = path.join(dir, child)
      try {
        const s = await stat(filePath)
        if (s.isFile()) files.push({ filePath, size: s.size, mtimeMs: s.mtimeMs })
      } catch {
        // Removed concurrently.
      }
    }
  }
  return { dirs, files }
}

/** Removes variants unused for 30 days, then evicts least recently used until under the size cap. */
export async function sweepVariantCache(
  opts: { dryRun?: boolean; now?: number } = {},
): Promise<{ removedFiles: number; removedBytes: number; remainingBytes: number }> {
  const now = opts.now ?? Date.now()
  const cacheDir = getVariantCacheDir()
  const { dirs, files } = await listEntries(cacheDir)

  const toRemove: CacheEntry[] = []
  const keep: CacheEntry[] = []
  for (const entry of files) {
    const age = now - entry.mtimeMs
    const isTmp = entry.filePath.endsWith('.tmp')
    if (age > UNUSED_MAX_AGE_MS || (isTmp && age > STALE_TMP_AGE_MS)) toRemove.push(entry)
    else keep.push(entry)
  }

  keep.sort((a, b) => a.mtimeMs - b.mtimeMs)
  let total = keep.reduce((sum, e) => sum + e.size, 0)
  const cap = maxCacheBytes()
  while (total > cap && keep.length > 0) {
    const oldest = keep.shift()!
    toRemove.push(oldest)
    total -= oldest.size
  }

  let removedBytes = 0
  for (const entry of toRemove) {
    removedBytes += entry.size
    if (!opts.dryRun) await rm(entry.filePath, { force: true }).catch(() => {})
  }
  if (!opts.dryRun) {
    for (const dir of dirs) await rmdir(dir).catch(() => {})
  }

  return { removedFiles: toRemove.length, removedBytes, remainingBytes: total }
}

function maybeSweep(): void {
  if (sweeping || Math.random() >= SWEEP_PROBABILITY) return
  sweeping = true
  sweepVariantCache()
    .catch((error) => log.warn({ err: error }, 'Media variant sweep failed'))
    .finally(() => {
      sweeping = false
    })
}

export async function deleteVariantsFor(filenames: (string | null | undefined)[]): Promise<void> {
  const cacheDir = getVariantCacheDir()
  for (const filename of filenames) {
    if (!filename || !isSafeFilename(filename)) continue
    await rm(path.join(cacheDir, filename), { recursive: true, force: true })
  }
}
