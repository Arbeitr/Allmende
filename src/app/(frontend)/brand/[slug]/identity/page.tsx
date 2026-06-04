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
    brand.positioningStatement ||
    brand.selfUnderstanding ||
    brand.goals?.length ||
    brand.brandPromise ||
    brand.uniqueValueProposition ||
    brand.brandEssence ||
    brand.taglines?.length
  if (!hasIdentityContent) notFound()

  // Check what other pages exist for prev/next navigation
  const [colorsExist] = await Promise.all([
    payload.find({
      collection: 'color-palettes',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
  ])

  const navSections = [
    brand.vision ? { id: 'vision', label: t('identity.vision') } : null,
    brand.values?.length ? { id: 'values', label: t('identity.values') } : null,
    brand.personality?.length ? { id: 'personality', label: t('identity.personality') } : null,
    brand.targetAudience ? { id: 'target-audience', label: t('identity.targetAudience') } : null,
    brand.brandStory ? { id: 'brand-story', label: t('identity.brandStory') } : null,
    brand.positioningStatement ? { id: 'positioning', label: t('identity.positioning') } : null,
    brand.selfUnderstanding
      ? { id: 'self-understanding', label: t('identity.selfUnderstanding') }
      : null,
    brand.brandPromise ? { id: 'brand-promise', label: t('identity.brandPromise') } : null,
    brand.uniqueValueProposition
      ? { id: 'uvp', label: t('identity.uniqueValueProposition') }
      : null,
    brand.goals?.length ? { id: 'goals', label: t('identity.goals') } : null,
    brand.brandEssence ? { id: 'brand-essence', label: t('identity.brandEssence') } : null,
    brand.taglines?.length ? { id: 'taglines', label: t('identity.taglines') } : null,
  ].filter((s): s is { id: string; label: string } => s !== null)

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('sections.identity')}
      backLabel={t('backToOverview')}
      navSections={navSections}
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
          <section id="vision">
            <h2 className="text-xl font-semibold mb-4">{t('identity.vision')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.vision} />
            </div>
          </section>
        )}

        {/* Values */}
        {brand.values && brand.values.length > 0 && (
          <section id="values">
            <h2 className="text-xl font-semibold mb-4">{t('identity.values')}</h2>
            <ValuesGrid values={brand.values} />
          </section>
        )}

        {/* Personality */}
        {brand.personality && brand.personality.length > 0 && (
          <section id="personality">
            <h2 className="text-xl font-semibold mb-4">{t('identity.personality')}</h2>
            <PersonalityTraits traits={brand.personality} />
          </section>
        )}

        {/* Target Audience */}
        {brand.targetAudience && (
          <section id="target-audience">
            <h2 className="text-xl font-semibold mb-4">{t('identity.targetAudience')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.targetAudience} />
            </div>
          </section>
        )}

        {/* Brand Story */}
        {brand.brandStory && (
          <section id="brand-story">
            <h2 className="text-xl font-semibold mb-4">{t('identity.brandStory')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.brandStory} />
            </div>
          </section>
        )}

        {/* Positioning */}
        {brand.positioningStatement && (
          <section id="positioning">
            <h2 className="text-xl font-semibold mb-4">{t('identity.positioning')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.positioningStatement} />
            </div>
          </section>
        )}

        {/* Self-Understanding */}
        {brand.selfUnderstanding && (
          <section id="self-understanding">
            <h2 className="text-xl font-semibold mb-4">{t('identity.selfUnderstanding')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.selfUnderstanding} />
            </div>
          </section>
        )}

        {/* Brand Promise */}
        {brand.brandPromise && (
          <section id="brand-promise">
            <h2 className="text-xl font-semibold mb-4">{t('identity.brandPromise')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.brandPromise} />
            </div>
          </section>
        )}

        {/* Unique Value Proposition */}
        {brand.uniqueValueProposition && (
          <section id="uvp">
            <h2 className="text-xl font-semibold mb-4">{t('identity.uniqueValueProposition')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.uniqueValueProposition} />
            </div>
          </section>
        )}

        {/* Goals */}
        {brand.goals && brand.goals.length > 0 && (
          <section id="goals">
            <h2 className="text-xl font-semibold mb-4">{t('identity.goals')}</h2>
            <ol className="space-y-3">
              {brand.goals.map((goal, index) => (
                <li key={index} className="rounded-lg border bg-card p-4">
                  <div className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {index + 1}
                    </span>
                    <div>
                      <p className="font-medium">{goal.title}</p>
                      {goal.description && (
                        <p className="mt-1 text-sm text-muted-foreground">{goal.description}</p>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Brand Essence */}
        {brand.brandEssence && (
          <section id="brand-essence">
            <h2 className="text-xl font-semibold mb-4">{t('identity.brandEssence')}</h2>
            <blockquote className="rounded-lg border-l-4 border-primary bg-primary/5 px-6 py-4">
              <p className="text-2xl font-semibold italic text-primary">{brand.brandEssence}</p>
            </blockquote>
          </section>
        )}

        {/* Taglines */}
        {brand.taglines && brand.taglines.length > 0 && (
          <section id="taglines">
            <h2 className="text-xl font-semibold mb-4">{t('identity.taglines')}</h2>
            <div className="space-y-3">
              {brand.taglines.map((item, index) => {
                const contextColors: Record<string, string> = {
                  primary: 'bg-primary/10 text-primary',
                  secondary: 'bg-muted text-muted-foreground',
                  campaign: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
                }
                const colorClass = item.context
                  ? (contextColors[item.context] ?? contextColors.secondary)
                  : contextColors.secondary
                return (
                  <div key={index} className="rounded-lg border bg-card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium">{item.tagline}</p>
                      {item.context && (
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${colorClass}`}
                        >
                          {t(`identity.taglinesContext.${item.context}`)}
                        </span>
                      )}
                    </div>
                    {item.usage && (
                      <p className="mt-2 text-sm text-muted-foreground">{item.usage}</p>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </BrandDetailLayout>
  )
}
