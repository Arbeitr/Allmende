import { getPayload } from 'payload'
import type { Where } from 'payload'
import { notFound } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { LayoutSystemDisplay } from '@/components/brand/LayoutSystemDisplay'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('visual.layouts')} - ${brand.name}`,
    description: `${t('hub.layoutsDescription')} - ${brand.name}`,
  }
}

export default async function LayoutsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) notFound()

  const { user } = await payload.auth({ headers })
  const isInternalUser =
    user?.role === 'creator' || user?.role === 'admin' || user?.role === 'sub-admin'
  const noPrivateFilter: Where = {
    or: [{ isPrivate: { equals: false } }, { isPrivate: { exists: false } }],
  }

  // Fetch layout systems for this brand
  const layoutSystems = await payload.find({
    collection: 'layout-systems',
    where: isInternalUser
      ? { brand: { equals: brand.id } }
      : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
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

  const hasVoice =
    brand.tonalityMatrix?.length || brand.voiceAttributes?.length || brand.languageGuidelines

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('visual.layouts')}
      backLabel={t('backToOverview')}
      prevPage={
        iconographyGuidelines.docs.length > 0
          ? { href: `/brand/${slug}/iconography`, label: t('visual.iconography') }
          : null
      }
      nextPage={hasVoice ? { href: `/brand/${slug}/voice`, label: t('sections.voice') } : null}
    >
      <LayoutSystemDisplay systems={layoutSystems.docs} />
    </BrandDetailLayout>
  )
}
