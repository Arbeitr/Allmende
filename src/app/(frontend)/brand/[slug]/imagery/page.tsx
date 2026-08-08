import { getPayload } from 'payload'
import type { Where } from 'payload'
import { notFound } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { ImageryDisplay } from '@/components/brand/ImageryDisplay'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('visual.imagery')} - ${brand.name}`,
    description: `${t('hub.imageryDescription')} - ${brand.name}`,
  }
}

export default async function ImageryPage({ params }: { params: Promise<{ slug: string }> }) {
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

  // Fetch imagery guidelines for this brand
  const imageryGuidelines = await payload.find({
    collection: 'imagery-guidelines',
    where: isInternalUser
      ? { brand: { equals: brand.id } }
      : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
    limit: 10,
    depth: 2,
  })

  if (imageryGuidelines.docs.length === 0) notFound()

  // Check what other pages exist for prev/next navigation
  const [logoSets, iconographyGuidelines] = await Promise.all([
    payload.find({
      collection: 'logo-sets',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
    payload.find({
      collection: 'iconography-guidelines',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
  ])

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('visual.imagery')}
      backLabel={t('backToOverview')}
      prevPage={
        logoSets.docs.length > 0 ? { href: `/brand/${slug}/logos`, label: t('visual.logos') } : null
      }
      nextPage={
        iconographyGuidelines.docs.length > 0
          ? { href: `/brand/${slug}/iconography`, label: t('visual.iconography') }
          : null
      }
    >
      <ImageryDisplay guidelines={imageryGuidelines.docs} />
    </BrandDetailLayout>
  )
}
