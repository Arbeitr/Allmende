import path from 'path'
import { APIError } from 'payload'
import { fileTypeFromBuffer } from 'file-type'
import { sanitizeSvg } from '@/lib/svg-sanitize'

/** Canonical MIME type -> extensions accepted for that type. */
const ALLOWED: Record<string, string[]> = {
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
  'image/avif': ['.avif'],
  'image/svg+xml': ['.svg'],
  'application/pdf': ['.pdf'],
  'application/zip': ['.zip'],
  'application/postscript': ['.eps', '.ai', '.ps'],
  'font/woff': ['.woff'],
  'font/woff2': ['.woff2'],
  'font/ttf': ['.ttf'],
  'font/otf': ['.otf'],
}

/** Declared MIME types accepted by Payload's upload `mimeTypes` option. */
export const ALLOWED_UPLOAD_MIME_TYPES = [
  ...Object.keys(ALLOWED),
  'application/font-woff',
  'application/font-woff2',
  'application/x-font-ttf',
  'application/x-font-otf',
  'application/x-font-woff',
  'application/vnd.ms-opentype',
]

// file-type reports some formats under alternative names
const DETECTED_ALIASES: Record<string, string> = {
  'application/x-font-ttf': 'font/ttf',
  'application/font-sfnt': 'font/otf',
  'application/vnd.ms-opentype': 'font/otf',
  'application/eps': 'application/postscript',
  'application/illustrator': 'application/pdf',
}

// Keep unambiguous to avoid ReDoS: a comment body cannot run past its first "-->",
// and the second comment loop only follows a DOCTYPE. `\s` also matches a BOM.
const SVG_START =
  /^\s*(?:<\?xml[^>]*\?>\s*)?(?:<!--(?:[^-]|-[^-]|--+[^->])*--+>\s*)*(?:<!DOCTYPE[^>]*>\s*(?:<!--(?:[^-]|-[^-]|--+[^->])*--+>\s*)*)?<svg[\s>]/i

function reject(message: string): never {
  throw new APIError(message, 400, undefined, true)
}

function isSvg(buffer: Buffer): boolean {
  return SVG_START.test(buffer.subarray(0, 4096).toString('utf8'))
}

/** Detect the real MIME type from file content. Returns null when unknown. */
export async function detectMimeType(buffer: Buffer): Promise<string | null> {
  if (buffer.length === 0) return null
  const detected = await fileTypeFromBuffer(buffer)
  if (detected && detected.mime !== 'application/xml') {
    return DETECTED_ALIASES[detected.mime] ?? detected.mime
  }
  if (isSvg(buffer)) return 'image/svg+xml'
  const head = buffer.subarray(0, 4).toString('latin1')
  if (head === 'OTTO') return 'font/otf'
  if (head === 'true' || buffer.subarray(0, 4).equals(Buffer.from([0, 1, 0, 0]))) return 'font/ttf'
  if (buffer.subarray(0, 2).toString('latin1') === '%!') return 'application/postscript'
  // DOS EPS binary header
  if (buffer.subarray(0, 4).equals(Buffer.from([0xc5, 0xd0, 0xd3, 0xc6]))) {
    return 'application/postscript'
  }
  return null
}

export type UploadFile = { data: Buffer; name: string; size: number; mimetype: string }

/**
 * Verifies that the file content is an allowed type matching its extension and
 * sanitizes SVGs. Mutates `file` (data, size, mimetype) and throws a 400 APIError on rejection.
 */
export async function validateAndSanitizeUpload(file: UploadFile): Promise<void> {
  const ext = path.extname(file.name).toLowerCase()
  const detected = await detectMimeType(file.data)

  if (!detected || !ALLOWED[detected]) {
    reject(`File content is not an allowed type (${detected ?? 'unknown'}).`)
  }
  if (!ALLOWED[detected].includes(ext)) {
    reject(`File extension "${ext}" does not match its content (${detected}).`)
  }

  if (detected === 'image/svg+xml') {
    file.data = sanitizeSvg(file.data)
    file.size = file.data.length
  }
  file.mimetype = detected
}
