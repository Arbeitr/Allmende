import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { LayoutSystemDisplay } from '@/components/brand/LayoutSystemDisplay'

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
    title: `${t('visual.layouts')} - ${brand.name}`,
    description: `${t('hub.layoutsDescription')} - ${brand.name}`,
  }
}

export default async function LayoutsPage({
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

  // Fetch layout systems for this brand
  const layoutSystems = await payload.find({
    collection: 'layout-systems',
    where: { brand: { equals: brand.id } },
    limit: 10,
    depth: 2,
  })

  if (layoutSystems.docs.length === 0) notFound()

  // Check what other pages exist for prev/next navigation
  const iconographyGuidelines = await payload.find({
    collection: 'iconography-guidelines',
    where: { brand: { equals: brand.id } },
    limit: 1,
  })

  const hasVoice = brand.tonalityMatrix?.length || brand.voiceAttributes?.length || brand.languageGuidelines

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('visual.layouts')}
      backLabel={t('backToOverview')}
      prevPage={iconographyGuidelines.docs.length > 0
        ? { href: `/brand/${slug}/iconography`, label: t('visual.iconography') }
        : null
      }
      nextPage={hasVoice
        ? { href: `/brand/${slug}/voice`, label: t('sections.voice') }
        : null
      }
    >
      <LayoutSystemDisplay systems={layoutSystems.docs} />
    </BrandDetailLayout>
  )
}
