import type { TypographySpec } from '@/payload-types'

const CATEGORY_VARS: Record<TypographySpec['category'], string> = {
  heading: '--font-heading',
  subheading: '--font-subheading',
  body: '--font-body',
  ui: '--font-ui',
  caption: '--font-caption',
  display: '--font-display',
}

export function getBrandFontVars(
  specs: Pick<TypographySpec, 'category' | 'fontFamily' | 'googleFontUrl'>[],
): { vars: Record<string, string>; fontUrls: string[] } {
  const vars: Record<string, string> = {}
  const fontUrls = new Set<string>()

  for (const spec of specs) {
    if (spec.googleFontUrl) fontUrls.add(spec.googleFontUrl)

    const name = CATEGORY_VARS[spec.category]
    if (name && !vars[name]) vars[name] = `'${spec.fontFamily}'`
  }

  // Kept for consumers that still read the legacy variable
  if (vars['--font-heading']) vars['--font-brand'] = vars['--font-heading']

  return { vars, fontUrls: Array.from(fontUrls) }
}
