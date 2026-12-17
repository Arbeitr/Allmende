import { getPayload } from 'payload'
import { notFound, permanentRedirect, redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { guidelineHref } from '@/lib/utils/guideline-href'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { GuidelineView } from '@/components/brand/GuidelineView'

type Params = Promise<{ slug: string; guide: string }>

export async function generateMetadata({ params }: { params: Params }) {
  const { slug, guide } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const { user } = await payload.auth({ headers: await getHeaders() })

  const result = await payload.find({
    collection: 'guidelines',
    where: { slug: { equals: guide } },
    limit: 1,
    depth: 1,
    user: user ?? undefined,
    overrideAccess: false,
  })
  const guideline = result.docs[0]
  if (!guideline) return { title: t('notFound') }

  const brandName = typeof guideline.brand === 'object' && guideline.brand?.name
  return {
    title: `${guideline.title} - ${brandName || slug}`,
    description: guideline.excerpt || '',
  }
}

export default async function BrandGuidelinePage({ params }: { params: Params }) {
  const { slug, guide } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) notFound()

  const result = await payload.find({
    collection: 'guidelines',
    where: { slug: { equals: guide } },
    limit: 1,
    depth: 3,
    user: user ?? undefined,
    overrideAccess: false,
  })
  const guideline = result.docs[0]

  if (!guideline) {
    // Restricted (visibility gate) rather than missing → send anonymous users to login
    if (!user) {
      const unrestricted = await payload.find({
        collection: 'guidelines',
        where: { slug: { equals: guide } },
        limit: 1,
        depth: 0,
      })
      if (unrestricted.docs[0]) {
        redirect(`/login?redirect=${encodeURIComponent(guidelineHref(guide, slug))}`)
      }
    }
    notFound()
  }

  const ownBrand = typeof guideline.brand === 'object' ? guideline.brand : null
  const ownBrandId = ownBrand ? ownBrand.id : guideline.brand
  if (ownBrandId !== brand.id) {
    permanentRedirect(guidelineHref(guideline.slug, ownBrand?.slug))
  }

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={guideline.title}
      backLabel={t('backToOverview')}
    >
      <GuidelineView guideline={guideline} brandSlug={slug} />
    </BrandDetailLayout>
  )
}
