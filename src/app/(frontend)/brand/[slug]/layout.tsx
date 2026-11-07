import React from 'react'
import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import config from '@/payload.config'
import { BrandCacheProvider } from '@/components/brand/BrandCacheProvider'
import { BrandColorsProvider } from '@/components/brand/BrandColorsProvider'
import { buildBrandColorMap } from '@/lib/lexical/brandColor/shared'
import { getBrandFontVars } from '@/lib/utils/brand-font-vars'
import { getVisibleBrandPalettes } from '@/lib/utils/get-visible-brand-palettes'
import { pickBrandAccent } from '@/lib/utils/pick-brand-accent'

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
    const { user } = await payload.auth({ headers: await getHeaders() })

    // Fetch colors and typography specs in parallel
    const [visiblePalettes, typoResult] = await Promise.all([
      getVisibleBrandPalettes({ payload, brandId: brand.id, user }),
      payload.find({
        collection: 'typography-specs',
        where: { brand: { equals: brand.id } },
        limit: 20,
        depth: 0,
      }),
    ])

    const hex = pickBrandAccent(visiblePalettes)
    if (hex) {
      cssVars = {
        '--brand-primary': hex,
        '--brand-primary-muted': `${hex}26`,
      } as React.CSSProperties
    }

    // Build font CSS variables from typography specs
    const { vars: fontVars, fontUrls: fontLinks } = getBrandFontVars(typoResult.docs)

    if (Object.keys(fontVars).length > 0) {
      cssVars = { ...cssVars, ...fontVars } as React.CSSProperties
    }

    // Return font link tags alongside the layout div

    return (
      <div style={cssVars}>
        {fontLinks.map((url) => (
          // eslint-disable-next-line @next/next/no-page-custom-font
          <link key={url} rel="stylesheet" href={url} precedence="default" />
        ))}
        <BrandColorsProvider colors={buildBrandColorMap(visiblePalettes)} brandSlug={slug}>
          <BrandCacheProvider slug={slug}>{children}</BrandCacheProvider>
        </BrandColorsProvider>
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
