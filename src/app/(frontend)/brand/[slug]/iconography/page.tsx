import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { IconographyDisplay } from '@/components/brand/IconographyDisplay'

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
    title: `${t('visual.iconography')} - ${brand.name}`,
    description: `${t('hub.iconographyDescription')} - ${brand.name}`,
  }
}

export default async function IconographyPage({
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

  // Fetch iconography guidelines for this brand
  const iconographyGuidelines = await payload.find({
    collection: 'iconography-guidelines',
    where: { brand: { equals: brand.id } },
    limit: 10,
    depth: 2,
  })

  if (iconographyGuidelines.docs.length === 0) notFound()

  // Check what other pages exist for prev/next navigation
  const [imageryGuidelines, layoutSystems] = await Promise.all([
    payload.find({
      collection: 'imagery-guidelines',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
    payload.find({
      collection: 'layout-systems',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
  ])

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('visual.iconography')}
      backLabel={t('backToOverview')}
      prevPage={imageryGuidelines.docs.length > 0
        ? { href: `/brand/${slug}/imagery`, label: t('visual.imagery') }
        : null
      }
      nextPage={layoutSystems.docs.length > 0
        ? { href: `/brand/${slug}/layouts`, label: t('visual.layouts') }
        : null
      }
    >
      <IconographyDisplay guidelines={iconographyGuidelines.docs} />
    </BrandDetailLayout>
  )
}
