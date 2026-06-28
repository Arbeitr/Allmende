import React from 'react'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { BrandCacheProvider } from '@/components/brand/BrandCacheProvider'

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
    // Prefer a primary palette, fall back to any palette
    let paletteResult = await payload.find({
      collection: 'color-palettes',
      where: {
        and: [{ brand: { equals: brand.id } }, { type: { equals: 'primary' } }],
      },
      limit: 1,
      depth: 0,
    })

    if (!paletteResult.docs.length) {
      paletteResult = await payload.find({
        collection: 'color-palettes',
        where: { brand: { equals: brand.id } },
        limit: 1,
        depth: 0,
      })
    }

    const hex = paletteResult.docs[0]?.colors?.[0]?.hex
    if (hex) {
      cssVars = {
        '--brand-primary': hex,
        '--brand-primary-muted': `${hex}26`,
      } as React.CSSProperties
    }
  }

  return (
    <div style={cssVars}>
      <BrandCacheProvider slug={slug}>{children}</BrandCacheProvider>
    </div>
  )
}
