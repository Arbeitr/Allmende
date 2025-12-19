import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { ColorPaletteDisplay } from '@/components/brand/ColorPaletteDisplay'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const brands = await payload.find({
    collection: 'brands',
    where: { slug: { equals: slug } },
    limit: 1,
  })

  const brand = brands.docs[0]
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('visual.colors')} - ${brand.name}`,
    description: `${t('hub.colorsDescription')} - ${brand.name}`,
  }
}

export default async function ColorsPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  // Fetch brand
  const brands = await payload.find({
    collection: 'brands',
    where: { slug: { equals: slug } },
    limit: 1,
  })

  const brand = brands.docs[0]
  if (!brand) notFound()

  // Fetch color palettes for this brand
  const colorPalettes = await payload.find({
    collection: 'color-palettes',
    where: { brand: { equals: brand.id } },
    limit: 50,
    depth: 1,
  })

  if (colorPalettes.docs.length === 0) notFound()

  // Check what other pages exist for prev/next navigation
  const [typographyExists, logoExists] = await Promise.all([
    payload.find({
      collection: 'typography-specs',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
    payload.find({
      collection: 'logo-sets',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
  ])

  const hasIdentity = brand.vision || brand.values?.length || brand.personality?.length

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('visual.colors')}
      backLabel={t('backToOverview')}
      prevPage={hasIdentity ? { href: `/brand/${slug}/identity`, label: t('sections.identity') } : null}
      nextPage={typographyExists.docs.length > 0 
        ? { href: `/brand/${slug}/typography`, label: t('visual.typography') }
        : logoExists.docs.length > 0
          ? { href: `/brand/${slug}/logos`, label: t('visual.logos') }
          : null
      }
    >
      <ColorPaletteDisplay palettes={colorPalettes.docs} />
    </BrandDetailLayout>
  )
}
