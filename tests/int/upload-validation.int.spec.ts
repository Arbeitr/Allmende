// @vitest-environment node
import { describe, it, expect } from 'vitest'
import sharp from 'sharp'
import { Forbidden } from 'payload'
import { Media } from '@/collections/Media'
import { validateAndSanitizeUpload, detectMimeType } from '@/lib/upload-validation'
import { sanitizeSvg } from '@/lib/svg-sanitize'

const file = (name: string, content: string | Buffer, mimetype = 'application/octet-stream') => {
  const data = Buffer.isBuffer(content) ? content : Buffer.from(content)
  return { name, data, size: data.length, mimetype }
}

const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"'

describe('sanitizeSvg', () => {
  it.each([
    [
      'script tag',
      `<svg ${SVG_NS}><script>alert(1)</script><rect width="1" height="1"/></svg>`,
      /script|alert/i,
    ],
    ['onload', `<svg ${SVG_NS} onload="alert(1)"><rect width="1" height="1"/></svg>`, /onload/i],
    [
      'javascript href',
      `<svg ${SVG_NS}><a href="javascript:alert(1)"><rect width="1" height="1"/></a></svg>`,
      /javascript:/i,
    ],
    [
      'foreignObject',
      `<svg ${SVG_NS}><foreignObject><iframe src="x"></iframe></foreignObject></svg>`,
      /foreignObject|iframe/i,
    ],
    [
      'external use',
      `<svg ${SVG_NS}><use href="http://evil.example/x.svg#a"/></svg>`,
      /evil\.example/,
    ],
  ])('removes %s', (_n, input, forbidden) => {
    const out = sanitizeSvg(Buffer.from(input)).toString()
    expect(out).not.toMatch(forbidden)
  })

  it('keeps gradients and renders identically', async () => {
    const svg = `<svg ${SVG_NS} viewBox="0 0 20 20" width="40" height="40"><defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient></defs><style>.a{opacity:.8}</style><rect class="a" width="20" height="20" fill="url(#g)"/></svg>`
    const out = sanitizeSvg(Buffer.from(svg))
    const [a, b] = await Promise.all([
      sharp(Buffer.from(svg)).raw().toBuffer(),
      sharp(out).raw().toBuffer(),
    ])
    expect(b.equals(a)).toBe(true)
  })
})

describe('validateAndSanitizeUpload', () => {
  it('rejects HTML renamed to .png and .svg', async () => {
    for (const name of ['a.png', 'a.svg']) {
      await expect(
        validateAndSanitizeUpload(
          file(name, '<html><script>alert(1)</script></html>', 'image/png'),
        ),
      ).rejects.toThrow()
    }
  })

  it('rejects extension that does not match content', async () => {
    const png = await sharp({ create: { width: 1, height: 1, channels: 3, background: '#fff' } })
      .png()
      .toBuffer()
    await expect(validateAndSanitizeUpload(file('a.svg', png))).rejects.toThrow()
  })

  it('accepts real PNG/JPEG/PDF and ignores the declared mimetype', async () => {
    const base = sharp({ create: { width: 2, height: 2, channels: 3, background: '#fff' } })
    const png = file('a.png', await base.clone().png().toBuffer(), 'text/html')
    await validateAndSanitizeUpload(png)
    expect(png.mimetype).toBe('image/png')
    await validateAndSanitizeUpload(file('a.jpeg', await base.clone().jpeg().toBuffer()))
    await validateAndSanitizeUpload(file('a.pdf', '%PDF-1.4\n%%EOF'))
  })

  it('sanitizes SVG content and updates size', async () => {
    const f = file(
      'a.svg',
      `<?xml version="1.0"?><svg ${SVG_NS}><script>x()</script><rect width="1" height="1"/></svg>`,
    )
    await validateAndSanitizeUpload(f)
    expect(f.data.toString()).not.toMatch(/script/)
    expect(f.size).toBe(f.data.length)
  })

  it('detects svg and unknown content', async () => {
    expect(await detectMimeType(Buffer.from(`<svg ${SVG_NS}/>`))).toBe('image/svg+xml')
    expect(await detectMimeType(Buffer.from('hello'))).toBeNull()
  })

  it.each([
    ['a BOM', '\uFEFF'],
    ['an XML declaration', '<?xml version="1.0"?>\n'],
    ['comments with dashes', '<!-- a - b -- c -->\n<!---->\n'],
    ['comments around a DOCTYPE', '<!-- a --><!DOCTYPE svg><!-- b --->'],
  ])('detects svg after %s', async (_n, preamble) => {
    expect(await detectMimeType(Buffer.from(`${preamble}<svg ${SVG_NS}/>`))).toBe('image/svg+xml')
  })

  it('does not let a comment swallow markup up to a later comment', async () => {
    const html = '<!--a--><html><!--b--><svg >'
    expect(await detectMimeType(Buffer.from(html))).toBeNull()
  })

  it('does not backtrack exponentially on repeated comment delimiters', async () => {
    // Sized so that a regression takes seconds rather than hanging the run
    const input = Buffer.from(`<!--${'--><!--'.repeat(24)}-->x`)
    const start = performance.now()
    expect(await detectMimeType(input)).toBeNull()
    expect(performance.now() - start).toBeLessThan(500)
  })
})

describe('Media upload hook', () => {
  const upload = (role: string | null, overrideAccess = false) => {
    const png = file('a.png', 'not a png')
    const args = { req: { file: png, user: role ? { role } : null, t: (key: string) => key } }
    const hook = Media.hooks!.beforeOperation![0]
    return hook({ args, operation: 'create', overrideAccess } as unknown as Parameters<
      typeof hook
    >[0])
  }

  it.each([null, 'viewer', 'yunohost_setup'])(
    'rejects %s before reading the file',
    async (role) => {
      await expect(upload(role)).rejects.toBeInstanceOf(Forbidden)
    },
  )

  it('still validates uploads by creators and system operations', async () => {
    await expect(upload('creator')).rejects.toThrow('not an allowed type')
    await expect(upload(null, true)).rejects.toThrow('not an allowed type')
  })
})
