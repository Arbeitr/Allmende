import { getPayload } from 'payload'
import type { Where } from 'payload'
import { notFound } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { TypographyDisplay } from '@/components/brand/TypographyDisplay'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('visual.typography')} - ${brand.name}`,
    description: `${t('hub.typographyDescription')} - ${brand.name}`,
  }
}

export default async function TypographyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const headers = await getHeaders()

  const { user } = await payload.auth({ headers })
  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) notFound()

  const isInternalUser =
    user?.role === 'creator' || user?.role === 'admin' || user?.role === 'sub-admin'
  const noPrivateFilter: Where = {
    or: [{ isPrivate: { equals: false } }, { isPrivate: { exists: false } }],
  }

  // Fetch typography specs for this brand
  const [typographySpecs, tAssets] = await Promise.all([
    payload.find({
      collection: 'typography-specs',
      where: isInternalUser
        ? { brand: { equals: brand.id } }
        : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
      limit: 50,
      depth: 1,
      user: user ?? undefined,
      overrideAccess: false,
    }),
    getTranslations('assets'),
  ])

  if (typographySpecs.docs.length === 0) notFound()

  // Check what other pages exist for prev/next navigation
  const [colorsExist, logosExist] = await Promise.all([
    payload.find({
      collection: 'color-palettes',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
    payload.find({
      collection: 'logo-sets',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
  ])

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('visual.typography')}
      backLabel={t('backToOverview')}
      prevPage={
        colorsExist.docs.length > 0
          ? { href: `/brand/${slug}/colors`, label: t('visual.colors') }
          : null
      }
      nextPage={
        logosExist.docs.length > 0
          ? { href: `/brand/${slug}/logos`, label: t('visual.logos') }
          : null
      }
    >
      <TypographyDisplay specs={typographySpecs.docs} specimenText={tAssets('sampleText')} />
    </BrandDetailLayout>
  )
}
