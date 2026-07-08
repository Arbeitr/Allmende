import { getPayload } from 'payload'
import { notFound, redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { TonalityMatrix } from '@/components/brand/TonalityMatrix'
import { RichText } from '@/components/RichText'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('sections.voice')} - ${brand.name}`,
    description: `${t('hub.voiceDescription')} - ${brand.name}`,
  }
}

export default async function VoicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  const brand = await getBrandBySlug({ slug, payload, headers, depth: 2 })
  if (!brand) notFound()

  if (brand.pageVisibility?.voicePrivate && !user)
    redirect(`/login?redirect=${encodeURIComponent(`/brand/${slug}/voice`)}`)

  const hasVoiceContent =
    brand.tonalityMatrix?.length ||
    brand.voiceAttributes?.length ||
    brand.languageGuidelines ||
    brand.internalCommunication ||
    brand.externalCommunication ||
    brand.terminologyGlossary?.length ||
    brand.nameUsage ||
    brand.boilerplateCopy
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
        and: [{ brand: { equals: brand.id } }, { showInNav: { equals: true } }],
      },
      limit: 1,
    }),
  ])

  const hasAccessibility =
    brand.colorContrastNotes ||
    brand.fontAccessibility ||
    brand.altTextGuidelines ||
    brand.inclusiveImageryNotes
  const hasGovernance =
    brand.brandContact?.name || brand.brandContact?.email || brand.usageRights || brand.lastReviewed

  const navSections = [
    brand.tonalityMatrix?.length ? { id: 'tonality', label: t('voice.tonality') } : null,
    brand.voiceAttributes?.length ? { id: 'attributes', label: t('voice.attributes') } : null,
    brand.languageGuidelines ? { id: 'language', label: t('voice.languageGuidelines') } : null,
    brand.nameUsage ? { id: 'name-usage', label: t('voice.nameUsage') } : null,
    brand.internalCommunication
      ? { id: 'internal', label: t('voice.internalCommunication') }
      : null,
    brand.externalCommunication
      ? { id: 'external', label: t('voice.externalCommunication') }
      : null,
    brand.boilerplateCopy ? { id: 'boilerplate', label: t('voice.boilerplateCopy') } : null,
    brand.terminologyGlossary?.length
      ? { id: 'glossary', label: t('voice.terminologyGlossary') }
      : null,
  ].filter((s): s is { id: string; label: string } => s !== null)

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('sections.voice')}
      backLabel={t('backToOverview')}
      navSections={navSections}
      prevPage={
        layoutsExist.docs.length > 0
          ? { href: `/brand/${slug}/layouts`, label: t('visual.layouts') }
          : logosExist.docs.length > 0
            ? { href: `/brand/${slug}/logos`, label: t('visual.logos') }
            : null
      }
      nextPage={
        guidelines.docs.length > 0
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
          <section
            id="tonality"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('voice.tonality')}
            </h2>
            <TonalityMatrix matrix={brand.tonalityMatrix} />
          </section>
        )}

        {/* Voice Attributes */}
        {brand.voiceAttributes && brand.voiceAttributes.length > 0 && (
          <section
            id="attributes"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('voice.attributes')}
            </h2>
            <div className="flex flex-wrap gap-3">
              {brand.voiceAttributes.map((attr, index) => (
                <span
                  key={index}
                  className="rounded-full px-4 py-2 text-sm font-medium"
                  style={{
                    backgroundColor:
                      'var(--brand-primary-muted, color-mix(in oklch, var(--primary) 15%, transparent))',
                    color: 'var(--brand-primary, var(--primary))',
                  }}
                >
                  {attr.attribute}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Language Guidelines */}
        {brand.languageGuidelines && (
          <section
            id="language"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('voice.languageGuidelines')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.languageGuidelines} />
            </div>
          </section>
        )}

        {/* Name Usage */}
        {brand.nameUsage && (
          <section
            id="name-usage"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('voice.nameUsage')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.nameUsage} />
            </div>
          </section>
        )}

        {/* Internal Communication */}
        {brand.internalCommunication && (
          <section
            id="internal"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('voice.internalCommunication')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.internalCommunication} />
            </div>
          </section>
        )}

        {/* External Communication */}
        {brand.externalCommunication && (
          <section
            id="external"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('voice.externalCommunication')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.externalCommunication} />
            </div>
          </section>
        )}

        {/* Boilerplate Copy */}
        {brand.boilerplateCopy && (
          <section
            id="boilerplate"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('voice.boilerplateCopy')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.boilerplateCopy} />
            </div>
          </section>
        )}

        {/* Terminology Glossary */}
        {brand.terminologyGlossary && brand.terminologyGlossary.length > 0 && (
          <section
            id="glossary"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('voice.terminologyGlossary')}
            </h2>
            <div className="overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left font-medium w-1/3">Term</th>
                    <th className="px-4 py-3 text-left font-medium">Definition</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {brand.terminologyGlossary.map((entry, index) => (
                    <tr key={index} className="bg-card hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium align-top">{entry.term}</td>
                      <td className="px-4 py-3 text-muted-foreground align-top">
                        {entry.definition}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </BrandDetailLayout>
  )
}
