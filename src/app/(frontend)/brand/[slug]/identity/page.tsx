import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { ValuesGrid } from '@/components/brand/ValuesGrid'
import { PersonalityTraits } from '@/components/brand/PersonalityTraits'
import { RichText } from '@/components/RichText'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('sections.identity')} - ${brand.name}`,
    description: `${t('hub.identityDescription')} - ${brand.name}`,
  }
}

export default async function IdentityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers, depth: 2 })
  if (!brand) notFound()

  const hasIdentityContent =
    brand.vision ||
    brand.values?.length ||
    brand.personality?.length ||
    brand.targetAudience ||
    brand.brandStory ||
    brand.positioningStatement
  if (!hasIdentityContent) notFound()

  // Check what other pages exist for prev/next navigation
  const [colorsExist] = await Promise.all([
    payload.find({
      collection: 'color-palettes',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
  ])

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('sections.identity')}
      backLabel={t('backToOverview')}
      prevPage={null}
      nextPage={
        colorsExist.docs.length > 0
          ? { href: `/brand/${slug}/colors`, label: t('visual.colors') }
          : null
      }
    >
      <div className="space-y-12">
        {/* Vision */}
        {brand.vision && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('identity.vision')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.vision} />
            </div>
          </section>
        )}

        {/* Values */}
        {brand.values && brand.values.length > 0 && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('identity.values')}</h2>
            <ValuesGrid values={brand.values} />
          </section>
        )}

        {/* Personality */}
        {brand.personality && brand.personality.length > 0 && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('identity.personality')}</h2>
            <PersonalityTraits traits={brand.personality} />
          </section>
        )}

        {/* Target Audience */}
        {brand.targetAudience && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('identity.targetAudience')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.targetAudience} />
            </div>
          </section>
        )}

        {/* Brand Story */}
        {brand.brandStory && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('identity.brandStory')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.brandStory} />
            </div>
          </section>
        )}

        {/* Positioning */}
        {brand.positioningStatement && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('identity.positioning')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.positioningStatement} />
            </div>
          </section>
        )}
      </div>
    </BrandDetailLayout>
  )
}
