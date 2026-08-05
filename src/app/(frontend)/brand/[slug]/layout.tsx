import React from 'react'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { BrandCacheProvider } from '@/components/brand/BrandCacheProvider'

/**
 * Pick the most usable accent color from a list of hex strings.
 * Prefers mid-lightness (25–75%), high-saturation colors.
 * Falls back progressively to avoid white/black extremes.
 */
function pickAccentHex(hexList: string[]): string | undefined {
  const toHsl = (hex: string) => {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return null
    const r = parseInt(hex.slice(1, 3), 16) / 255
    const g = parseInt(hex.slice(3, 5), 16) / 255
    const b = parseInt(hex.slice(5, 7), 16) / 255
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const l = (max + min) / 2
    const d = max - min
    const s = d === 0 ? 0 : l > 0.5 ? d / (2 - max - min) : d / (max + min)
    return { s, l }
  }

  // Pass 1: good saturation + mid lightness (ideal accent range)
  const candidates = hexList
    .map((hex) => ({ hex, hsl: toHsl(hex) }))
    .filter((c) => c.hsl && c.hsl.s > 0.2 && c.hsl.l > 0.25 && c.hsl.l < 0.75)
    .sort((a, b) => b.hsl!.s - a.hsl!.s) // prefer most saturated
  if (candidates[0]) return candidates[0].hex

  // Pass 2: any non-extreme lightness
  for (const hex of hexList) {
    const hsl = toHsl(hex)
    if (hsl && hsl.l > 0.15 && hsl.l < 0.85) return hex
  }

  return hexList[0]
}

export default async function BrandLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })

  // Resolve brand ID from slug for the palette query
  const brandResult = await payload.find({
    collection: 'brands',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
  })
  const brand = brandResult.docs[0]

  let cssVars: React.CSSProperties | undefined

  if (brand) {
    // Fetch colors and typography specs in parallel
    const [allPalettes, typoResult] = await Promise.all([
      payload.find({
        collection: 'color-palettes',
        where: { brand: { equals: brand.id } },
        limit: 20,
        depth: 0,
      }),
      payload.find({
        collection: 'typography-specs',
        where: { brand: { equals: brand.id } },
        limit: 20,
        depth: 0,
      }),
    ])

    // Sort: primary palettes first, then others
    const sorted = [...allPalettes.docs].sort((a) => (a.type === 'primary' ? -1 : 1))

    // Collect hex colors — primary palettes first (for precedence), then all palettes as fallback
    const primaryHex = sorted
      .filter((p) => p.type === 'primary')
      .flatMap((p) => (p.colors ?? []).map((c) => c.hex).filter(Boolean)) as string[]
    const allHex = sorted.flatMap((p) =>
      (p.colors ?? []).map((c) => c.hex).filter(Boolean),
    ) as string[]

    // Pick best accent from primary palette; only fall back to all palettes if primary
    // has no usable color (e.g., palette consists entirely of near-white/black tints)
    const hex = (primaryHex.length ? pickAccentHex(primaryHex) : undefined) ?? pickAccentHex(allHex)
    if (hex) {
      cssVars = {
        '--brand-primary': hex,
        '--brand-primary-muted': `${hex}26`,
      } as React.CSSProperties
    }

    // Build font CSS variables from typography specs
    const fontVars: Record<string, string> = {}
    const googleFontUrls = new Set<string>()

    for (const spec of typoResult.docs) {
      if (spec.googleFontUrl) googleFontUrls.add(spec.googleFontUrl)

      const value = `'${spec.fontFamily}'`
      if (spec.category === 'heading' && !fontVars['--font-heading']) {
        fontVars['--font-heading'] = value
        fontVars['--font-brand'] = value // backwards compat
      }
      if (spec.category === 'body' && !fontVars['--font-body']) {
        fontVars['--font-body'] = value
      }
      if (spec.category === 'ui' && !fontVars['--font-ui']) {
        fontVars['--font-ui'] = value
      }
      if (spec.category === 'caption' && !fontVars['--font-caption']) {
        fontVars['--font-caption'] = value
      }
      if (spec.category === 'display' && !fontVars['--font-display']) {
        fontVars['--font-display'] = value
      }
    }

    if (Object.keys(fontVars).length > 0) {
      cssVars = { ...cssVars, ...fontVars } as React.CSSProperties
    }

    // Return font link tags alongside the layout div
    const fontLinks = Array.from(googleFontUrls)

    return (
      <div style={cssVars}>
        {fontLinks.map((url) => (
          // eslint-disable-next-line @next/next/no-page-custom-font
          <link key={url} rel="stylesheet" href={url} precedence="default" />
        ))}
        <BrandCacheProvider slug={slug}>{children}</BrandCacheProvider>
      </div>
    )
  }

  // No brand found — render without scoped vars
  return (
    <div>
      <BrandCacheProvider slug={slug}>{children}</BrandCacheProvider>
    </div>
  )
}
