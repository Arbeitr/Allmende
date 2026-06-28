import { getPayload } from 'payload'
import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { IconChevronRight, IconBuilding } from '@tabler/icons-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Brand, Media } from '@/payload-types'

export const metadata = {
  title: 'Brand Portal - Brand Platform',
  description: 'Explore brand guidelines, assets, and resources',
}

export default async function BrandPortalPage({
  searchParams,
}: {
  searchParams: Promise<{ brand?: string }>
}) {
  const { brand: brandSlug } = await searchParams
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const headers = await getHeaders()

  // Get current user for access-controlled brand listing
  const { user } = await payload.auth({ headers })

  // Fetch brands respecting access control
  const brands = await payload.find({
    collection: 'brands',
    limit: 100,
    depth: 1,
    user: user ?? undefined,
    overrideAccess: false,
  })

  // If a brand slug is explicitly requested via URL, include unlisted brands
  if (brandSlug && !brands.docs.some((b) => b.slug === brandSlug)) {
    const unlisted = await payload.find({
      collection: 'brands',
      where: {
        and: [{ slug: { equals: brandSlug } }, { accessLevel: { equals: 'unlisted' } }],
      },
      limit: 1,
      depth: 1,
    })
    if (unlisted.docs[0]) {
      brands.docs.push(unlisted.docs[0])
    }
  }

  // If no brands exist, show empty state
  if (brands.docs.length === 0) {
    return (
      <div className="container py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">{t('title')}</h1>
          <p className="mt-2 text-muted-foreground">{t('description')}</p>
        </div>
        <div className="rounded-lg border border-dashed p-12 text-center">
          <h3 className="text-lg font-medium">{t('noBrands')}</h3>
          <p className="mt-1 text-muted-foreground">{t('noBrandsDesc')}</p>
        </div>
      </div>
    )
  }

  // Single brand: skip selector and redirect directly
  if (brands.docs.length === 1) {
    const onlyBrand = brands.docs[0]
    redirect(`/brand/${onlyBrand.slug}?brand=${onlyBrand.slug}`)
  }

  // Multiple brands: show brand selector grid
  return (
    <div className="container py-8">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold">{t('selectBrandTitle')}</h1>
        <p className="mt-2 text-muted-foreground max-w-2xl mx-auto">
          {t('selectBrandDescription')}
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto">
        {brands.docs.map((brand) => {
          const primaryLogo = brand.logo?.primary as Media | null

          return (
            <Link key={brand.id} href={`/brand/${brand.slug}?brand=${brand.slug}`}>
              <Card className="group h-full transition-all hover:shadow-lg hover:border-primary/50">
                <CardHeader className="text-center">
                  {/* Logo */}
                  <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-lg border bg-white p-4">
                    {primaryLogo?.url ? (
                      <Image
                        src={primaryLogo.url}
                        alt={brand.name}
                        width={64}
                        height={64}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <IconBuilding className="h-10 w-10 text-muted-foreground" />
                    )}
                  </div>
                  <CardTitle className="text-xl">{brand.name}</CardTitle>
                  {brand.tagline && (
                    <CardDescription className="mt-1">{brand.tagline}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="text-center">
                  <span className="inline-flex items-center text-sm font-medium text-primary group-hover:underline">
                    {t('exploreBrand')}
                    <IconChevronRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
