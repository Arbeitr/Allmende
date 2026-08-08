import { getPayload } from 'payload'
import type { Where } from 'payload'
import { notFound } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { LogoGallery } from '@/components/brand/LogoGallery'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('visual.logos')} - ${brand.name}`,
    description: `${t('hub.logosDescription')} - ${brand.name}`,
  }
}

export default async function LogosPage({ params }: { params: Promise<{ slug: string }> }) {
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

  // Fetch logo sets for this brand
  const logoSets = await payload.find({
    collection: 'logo-sets',
    where: isInternalUser
      ? { brand: { equals: brand.id } }
      : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
    limit: 50,
    depth: 2,
    user: user ?? undefined,
    overrideAccess: false,
  })

  if (logoSets.docs.length === 0) notFound()

  // Check what other pages exist for prev/next navigation
  const [typographyExists, imageryExists] = await Promise.all([
    payload.find({
      collection: 'typography-specs',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
    payload.find({
      collection: 'imagery-guidelines',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
  ])

  const hasVoice =
    brand.tonalityMatrix?.length || brand.voiceAttributes?.length || brand.languageGuidelines

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('visual.logos')}
      backLabel={t('backToOverview')}
      prevPage={
        typographyExists.docs.length > 0
          ? { href: `/brand/${slug}/typography`, label: t('visual.typography') }
          : null
      }
      nextPage={
        imageryExists.docs.length > 0
          ? { href: `/brand/${slug}/imagery`, label: t('visual.imagery') }
          : hasVoice
            ? { href: `/brand/${slug}/voice`, label: t('sections.voice') }
            : null
      }
    >
      <LogoGallery logos={logoSets.docs} />
    </BrandDetailLayout>
  )
}
