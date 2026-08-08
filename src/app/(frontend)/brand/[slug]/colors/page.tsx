import { getPayload } from 'payload'
import type { Where } from 'payload'
import { notFound } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { ColorPaletteDisplay } from '@/components/brand/ColorPaletteDisplay'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('visual.colors')} - ${brand.name}`,
    description: `${t('hub.colorsDescription')} - ${brand.name}`,
  }
}

export default async function ColorsPage({ params }: { params: Promise<{ slug: string }> }) {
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

  // Fetch color palettes for this brand
  const colorPalettes = await payload.find({
    collection: 'color-palettes',
    where: isInternalUser
      ? { brand: { equals: brand.id } }
      : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
    limit: 50,
    depth: 1,
    user: user ?? undefined,
    overrideAccess: false,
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
      prevPage={
        hasIdentity ? { href: `/brand/${slug}/identity`, label: t('sections.identity') } : null
      }
      nextPage={
        typographyExists.docs.length > 0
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
