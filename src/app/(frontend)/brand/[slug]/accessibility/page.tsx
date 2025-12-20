import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { RichText } from '@/components/RichText'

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
    title: `${t('sections.accessibility')} - ${brand.name}`,
    description: `${t('hub.accessibilityDescription')} - ${brand.name}`,
  }
}

export default async function AccessibilityPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  // Fetch brand with full depth for accessibility content
  const brands = await payload.find({
    collection: 'brands',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 2,
  })

  const brand = brands.docs[0]
  if (!brand) notFound()

  const hasAccessibilityContent = brand.colorContrastNotes || brand.fontAccessibility || brand.altTextGuidelines || brand.inclusiveImageryNotes
  if (!hasAccessibilityContent) notFound()

  // Check what other pages exist for prev/next navigation
  const [guidelines, hasVoice] = await Promise.all([
    payload.find({
      collection: 'guidelines',
      where: {
        and: [
          { brand: { equals: brand.id } },
          { showInNav: { equals: true } },
        ],
      },
      limit: 1,
    }),
    Promise.resolve(brand.tonalityMatrix?.length || brand.voiceAttributes?.length || brand.languageGuidelines),
  ])

  const hasGovernance = brand.brandContact?.name || brand.brandContact?.email || brand.usageRights || brand.lastReviewed

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('sections.accessibility')}
      backLabel={t('backToOverview')}
      prevPage={guidelines.docs.length > 0
        ? { href: `/brand/${slug}/guidelines`, label: t('sections.guidelines') }
        : hasVoice
          ? { href: `/brand/${slug}/voice`, label: t('sections.voice') }
          : null
      }
      nextPage={hasGovernance
        ? { href: `/brand/${slug}/governance`, label: t('sections.governance') }
        : null
      }
    >
      <div className="space-y-12">
        {/* Color Contrast Guidelines */}
        {brand.colorContrastNotes && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('accessibility.colorContrast')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.colorContrastNotes} />
            </div>
          </section>
        )}

        {/* Font Accessibility */}
        {brand.fontAccessibility && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('accessibility.fontAccessibility')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.fontAccessibility} />
            </div>
          </section>
        )}

        {/* Alt Text Guidelines */}
        {brand.altTextGuidelines && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('accessibility.altText')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.altTextGuidelines} />
            </div>
          </section>
        )}

        {/* Inclusive Imagery */}
        {brand.inclusiveImageryNotes && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('accessibility.inclusiveImagery')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.inclusiveImageryNotes} />
            </div>
          </section>
        )}
      </div>
    </BrandDetailLayout>
  )
}
