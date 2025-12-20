import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { TonalityMatrix } from '@/components/brand/TonalityMatrix'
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
    title: `${t('sections.voice')} - ${brand.name}`,
    description: `${t('hub.voiceDescription')} - ${brand.name}`,
  }
}

export default async function VoicePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  // Fetch brand with full depth for voice content
  const brands = await payload.find({
    collection: 'brands',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 2,
  })

  const brand = brands.docs[0]
  if (!brand) notFound()

  const hasVoiceContent = brand.tonalityMatrix?.length || brand.voiceAttributes?.length || brand.languageGuidelines
  if (!hasVoiceContent) notFound()

  // Check what other pages exist for prev/next navigation
  const [logosExist, layoutsExist, guidelines] = await Promise.all([
    payload.find({
      collection: 'logo-sets',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
    payload.find({
      collection: 'layout-systems',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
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
  ])

  const hasAccessibility = brand.colorContrastNotes || brand.fontAccessibility || brand.altTextGuidelines || brand.inclusiveImageryNotes
  const hasGovernance = brand.brandContact?.name || brand.brandContact?.email || brand.usageRights || brand.lastReviewed

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('sections.voice')}
      backLabel={t('backToOverview')}
      prevPage={layoutsExist.docs.length > 0 
        ? { href: `/brand/${slug}/layouts`, label: t('visual.layouts') }
        : logosExist.docs.length > 0
          ? { href: `/brand/${slug}/logos`, label: t('visual.logos') }
          : null
      }
      nextPage={guidelines.docs.length > 0
        ? { href: `/brand/${slug}/guidelines`, label: t('sections.guidelines') }
        : hasAccessibility 
          ? { href: `/brand/${slug}/accessibility`, label: t('sections.accessibility') }
          : hasGovernance
            ? { href: `/brand/${slug}/governance`, label: t('sections.governance') }
            : null
      }
    >
      <div className="space-y-12">
        {/* Tonality Matrix */}
        {brand.tonalityMatrix && brand.tonalityMatrix.length > 0 && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('voice.tonality')}</h2>
            <TonalityMatrix matrix={brand.tonalityMatrix} />
          </section>
        )}

        {/* Voice Attributes */}
        {brand.voiceAttributes && brand.voiceAttributes.length > 0 && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('voice.attributes')}</h2>
            <div className="flex flex-wrap gap-3">
              {brand.voiceAttributes.map((attr, index) => (
                <span
                  key={index}
                  className="rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary"
                >
                  {attr.attribute}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Language Guidelines */}
        {brand.languageGuidelines && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('voice.languageGuidelines')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.languageGuidelines} />
            </div>
          </section>
        )}
      </div>
    </BrandDetailLayout>
  )
}
