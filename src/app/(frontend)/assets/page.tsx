import { getPayload } from 'payload'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { headers as getHeaders } from 'next/headers'
import config from '@/payload.config'
import { IconDownload, IconPalette, IconTypography, IconPhoto } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ClearBrandFilter } from '@/components/brand/ClearBrandFilter'
import { DownloadableAssetsSection } from '@/components/assets/DownloadableAssetsSection'
import { AssetsBrandSelector } from '@/components/assets/AssetsBrandSelector'
import { AssetsSectionsWrapper } from '@/components/assets/AssetsSectionsWrapper'
import type { Where } from 'payload'

export const metadata = {
  title: 'Brand Assets - Brand Platform',
  description: 'Download brand assets including logos, colors, and fonts',
}

interface AssetsPageProps {
  searchParams: Promise<{ brand?: string }>
}

export default async function AssetsPage({ searchParams }: AssetsPageProps) {
  const { brand: brandSlug } = await searchParams
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('assets')
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  // If brand slug provided, get the brand ID for filtering
  let brandId: number | null = null
  let brandName: string | null = null

  if (brandSlug) {
    const brands = await payload.find({
      collection: 'brands',
      where: { slug: { equals: brandSlug } },
      limit: 1,
      user,
      overrideAccess: false,
    })
    if (brands.docs[0]) {
      brandId = brands.docs[0].id
      brandName = brands.docs[0].name
    } else {
      // Fallback: allow unlisted brands accessed via direct URL
      const unlisted = await payload.find({
        collection: 'brands',
        where: {
          and: [{ slug: { equals: brandSlug } }, { accessLevel: { equals: 'unlisted' } }],
        },
        limit: 1,
      })
      if (unlisted.docs[0]) {
        brandId = unlisted.docs[0].id
        brandName = unlisted.docs[0].name
      }
    }
  }

  // Build filter for brand-scoped queries
  const brandFilter: Where = brandId ? { brand: { equals: brandId } } : {}

  // Fetch all assets (filtered by brand if provided)
  const [logos, colorPalettes, typography, downloadableAssets] = await Promise.all([
    payload.find({ collection: 'logo-sets', where: brandFilter, limit: 100, depth: 2 }),
    payload.find({ collection: 'color-palettes', where: brandFilter, limit: 100 }),
    payload.find({ collection: 'typography-specs', where: brandFilter, limit: 100, depth: 1 }),
    payload.find({ collection: 'downloadable-assets', where: brandFilter, limit: 100, depth: 2 }),
  ])

  const hasAnyContent =
    logos.docs.length > 0 ||
    colorPalettes.docs.length > 0 ||
    typography.docs.length > 0 ||
    downloadableAssets.docs.length > 0

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('description')}</p>

        {/* Brand filter indicator */}
        {brandName ? (
          <ClearBrandFilter brandName={brandName} filteringByLabel={t('filteringBy')} />
        ) : (
          <AssetsBrandSelector />
        )}
      </div>

      <AssetsSectionsWrapper brandSlug={brandSlug ?? undefined}>
        {/* Empty state when no content at all */}
        {!hasAnyContent && (
          <div className="mb-12 rounded-lg border bg-muted/50 py-16 text-center text-muted-foreground">
            {brandName ? t('noAssetsForBrand', { brand: brandName }) : t('noAssetsAvailable')}
          </div>
        )}

        {/* Logos Section */}
        {logos.docs.length > 0 && (
          <section className="mb-12">
            <div className="mb-4 flex items-center gap-2">
              <IconPhoto className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-semibold">{t('logos')}</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {logos.docs.map((logo) => {
                const svgFile = logo.files?.svg as any
                const pngFile = logo.files?.png as any

                return (
                  <Card key={logo.id}>
                    <CardHeader>
                      <CardTitle className="text-base">{logo.name}</CardTitle>
                      <CardDescription>
                        {logo.variant} • {logo.format}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {svgFile?.url && (
                          <Button size="sm" variant="outline" asChild>
                            <a href={svgFile.url} download>
                              <IconDownload className="mr-1 h-3 w-3" />
                              SVG
                            </a>
                          </Button>
                        )}
                        {pngFile?.url && (
                          <Button size="sm" variant="outline" asChild>
                            <a href={pngFile.url} download>
                              <IconDownload className="mr-1 h-3 w-3" />
                              PNG
                            </a>
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </section>
        )}

        {/* Colors Section */}
        {colorPalettes.docs.length > 0 && (
          <section className="mb-12">
            <div className="mb-4 flex items-center gap-2">
              <IconPalette className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-semibold">{t('colorPalettes')}</h2>
            </div>
            <div className="space-y-6">
              {colorPalettes.docs.map((palette) => (
                <Card key={palette.id}>
                  <CardHeader>
                    <CardTitle className="text-base">{palette.name}</CardTitle>
                    {palette.description && (
                      <CardDescription>{palette.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-3">
                      {palette.colors?.map((color, i) => (
                        <div key={i} className="text-center">
                          <div
                            className="h-16 w-16 rounded-lg border shadow-sm"
                            style={{ backgroundColor: color.hex }}
                          />
                          <p className="mt-1 text-xs font-medium">{color.name}</p>
                          <p className="text-xs text-muted-foreground">{color.hex}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Typography Section */}
        {typography.docs.length > 0 && (
          <section className="mb-12">
            <div className="mb-4 flex items-center gap-2">
              <IconTypography className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-semibold">{t('typography')}</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {typography.docs.map((spec) => (
                <Card key={spec.id}>
                  <CardHeader>
                    <CardTitle className="text-base">{spec.name}</CardTitle>
                    <CardDescription>{spec.fontFamily}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl" style={{ fontFamily: spec.fontFamily }}>
                      {t('sampleText')}
                    </p>
                    {spec.googleFontUrl && (
                      <div className="mt-4">
                        <p className="mb-1 text-xs text-muted-foreground">{t('googleFontsUrl')}</p>
                        <code className="block rounded bg-muted p-2 text-xs break-all">
                          {spec.googleFontUrl}
                        </code>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Downloadable Templates Section */}
        <DownloadableAssetsSection assets={downloadableAssets.docs} />
      </AssetsSectionsWrapper>

      {/* Quick Links */}
      <section className="rounded-lg border bg-muted/50 p-6">
        <h3 className="mb-4 font-semibold">{t('needMoreDetails')}</h3>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" asChild>
            <Link href={brandSlug ? `/brand/${brandSlug}/logos` : '/brand'}>
              {t('logoGuidelines')}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={brandSlug ? `/brand/${brandSlug}/colors` : '/brand'}>
              {t('colorGuidelines')}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={brandSlug ? `/brand/${brandSlug}/typography` : '/brand'}>
              {t('typographyGuidelines')}
            </Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
