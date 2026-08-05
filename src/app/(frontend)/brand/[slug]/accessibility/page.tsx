import { getPayload } from 'payload'
import { notFound, redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { RichText } from '@/components/RichText'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('sections.accessibility')} - ${brand.name}`,
    description: `${t('hub.accessibilityDescription')} - ${brand.name}`,
  }
}

export default async function AccessibilityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  const brand = await getBrandBySlug({ slug, payload, headers, depth: 2 })
  if (!brand) notFound()

  if (brand.pageVisibility?.accessibilityPrivate && !user)
    redirect(`/login?redirect=${encodeURIComponent(`/brand/${slug}/accessibility`)}`)

  const hasAccessibilityContent =
    brand.colorContrastNotes ||
    brand.fontAccessibility ||
    brand.altTextGuidelines ||
    brand.inclusiveImageryNotes
  if (!hasAccessibilityContent) notFound()

  // Check what other pages exist for prev/next navigation
  const [guidelines, hasVoice] = await Promise.all([
    payload.find({
      collection: 'guidelines',
      where: {
        and: [{ brand: { equals: brand.id } }, { showInNav: { equals: true } }],
      },
      limit: 1,
    }),
    Promise.resolve(
      brand.tonalityMatrix?.length || brand.voiceAttributes?.length || brand.languageGuidelines,
    ),
  ])

  const navSections = [
    brand.colorContrastNotes
      ? { id: 'color-contrast', label: t('accessibility.colorContrast') }
      : null,
    brand.fontAccessibility
      ? { id: 'font-accessibility', label: t('accessibility.fontAccessibility') }
      : null,
    brand.altTextGuidelines ? { id: 'alt-text', label: t('accessibility.altText') } : null,
    brand.inclusiveImageryNotes
      ? { id: 'inclusive-imagery', label: t('accessibility.inclusiveImagery') }
      : null,
  ].filter((s): s is { id: string; label: string } => s !== null)

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('sections.accessibility')}
      backLabel={t('backToOverview')}
      navSections={navSections}
      prevPage={
        guidelines.docs.length > 0
          ? { href: `/brand/${slug}/guidelines`, label: t('sections.guidelines') }
          : hasVoice
            ? { href: `/brand/${slug}/voice`, label: t('sections.voice') }
            : null
      }
      nextPage={null}
    >
      <div className="space-y-12">
        {/* Color Contrast Guidelines */}
        {brand.colorContrastNotes && (
          <section id="color-contrast">
            <h2 className="text-xl font-semibold mb-4">{t('accessibility.colorContrast')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.colorContrastNotes} />
            </div>
          </section>
        )}

        {/* Font Accessibility */}
        {brand.fontAccessibility && (
          <section id="font-accessibility">
            <h2 className="text-xl font-semibold mb-4">{t('accessibility.fontAccessibility')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.fontAccessibility} />
            </div>
          </section>
        )}

        {/* Alt Text Guidelines */}
        {brand.altTextGuidelines && (
          <section id="alt-text">
            <h2 className="text-xl font-semibold mb-4">{t('accessibility.altText')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.altTextGuidelines} />
            </div>
          </section>
        )}

        {/* Inclusive Imagery */}
        {brand.inclusiveImageryNotes && (
          <section id="inclusive-imagery">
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
