import DOMPurify from 'isomorphic-dompurify'
import { APIError } from 'payload'

let hooksInstalled = false

function installHooks() {
  if (hooksInstalled) return
  hooksInstalled = true
  // Only same-document (#id) and raster data: image references may remain
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    for (const attr of ['href', 'xlink:href']) {
      const value = node.getAttribute?.(attr)
      if (value == null) continue
      const isFragment = value.trim().startsWith('#')
      const isRasterData = /^\s*data:image\/(?:png|jpe?g|gif|webp|avif);/i.test(value)
      if (!isFragment && !isRasterData) {
        node.removeAttribute(attr)
      }
    }
  })
}

/** Strips scripts, event handlers, foreignObject and external references from an SVG. */
export function sanitizeSvg(input: Buffer): Buffer {
  installHooks()
  const clean = DOMPurify.sanitize(input.toString('utf8'), {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject', 'iframe', 'object', 'embed', 'animate', 'set'],
    FORBID_ATTR: ['onload', 'onerror', 'onclick'],
    ADD_TAGS: ['style'],
    KEEP_CONTENT: false,
  })
  if (typeof clean !== 'string' || !/<svg[\s>]/i.test(clean)) {
    throw new APIError('SVG could not be sanitized.', 400, undefined, true)
  }
  return Buffer.from(clean, 'utf8')
}
