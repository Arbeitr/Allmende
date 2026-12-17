import type { Media, TypographySpec } from '@/payload-types'

type FontSpec = Pick<TypographySpec, 'fontFamily' | 'fontFile' | 'weights'>

const FORMATS: Record<string, string> = {
  woff2: 'woff2',
  woff: 'woff',
  ttf: 'truetype',
  otf: 'opentype',
}

// Values are editor-controlled: strip everything that could close a string or the <style> block.
function cssString(value: string): string {
  return value.replace(/[^\w\s.\-/%~:@+,()]/g, '')
}

function asMedia(file: unknown): Media | null {
  return file && typeof file === 'object' ? (file as Media) : null
}

function fontSrc(file: Media): string | null {
  if (!file.url) return null
  const ext = (file.filename ?? file.url).split('?')[0].split('.').pop()?.toLowerCase() ?? ''
  const format = FORMATS[ext]
  const url = `url("${cssString(file.url)}")`
  return format ? `${url} format("${format}")` : url
}

export function buildFontFaceCss(specs: FontSpec[]): string {
  const rules: string[] = []

  for (const spec of specs) {
    const family = cssString(spec.fontFamily ?? '').trim()
    if (!family) continue

    const sources: { file: Media; weight: string }[] = []
    const main = asMedia(spec.fontFile)
    if (main) sources.push({ file: main, weight: 'normal' })
    for (const w of spec.weights ?? []) {
      const file = asMedia(w.fontFile)
      if (file && /^[1-9]00$/.test(w.weight)) sources.push({ file, weight: w.weight })
    }

    for (const { file, weight } of sources) {
      const src = fontSrc(file)
      if (src) {
        rules.push(
          `@font-face{font-family:"${family}";src:${src};font-weight:${weight};font-style:normal;font-display:swap}`,
        )
      }
    }
  }

  return rules.join('\n')
}

export function BrandFontFaces({ specs }: { specs: FontSpec[] }) {
  const css = buildFontFaceCss(specs)
  if (!css) return null
  return <style dangerouslySetInnerHTML={{ __html: css }} />
}
