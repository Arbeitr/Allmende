import { getPayload } from 'payload'
import { notFound, redirect } from 'next/navigation'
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
  const { user } = await payload.auth({ headers })

  const brand = await getBrandBySlug({ slug, payload, headers, depth: 2 })
  if (!brand) notFound()

  if (brand.pageVisibility?.identityPrivate && !user)
    redirect(`/login?redirect=${encodeURIComponent(`/brand/${slug}/identity`)}`)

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
          <section
            id="vision"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.vision')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none text-lg leading-relaxed text-foreground/80">
              <RichText content={brand.vision} />
            </div>
          </section>
        )}

        {/* Values */}
        {brand.values && brand.values.length > 0 && (
          <section
            id="values"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.values')}
            </h2>
            <ValuesGrid values={brand.values} />
          </section>
        )}

        {/* Personality */}
        {brand.personality && brand.personality.length > 0 && (
          <section
            id="personality"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.personality')}
            </h2>
            <PersonalityTraits traits={brand.personality} />
          </section>
        )}

        {/* Target Audience */}
        {brand.targetAudience && (
          <section
            id="target-audience"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.targetAudience')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.targetAudience} />
            </div>
          </section>
        )}

        {/* Brand Story */}
        {brand.brandStory && (
          <section
            id="brand-story"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.brandStory')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.brandStory} />
            </div>
          </section>
        )}

        {/* Positioning */}
        {brand.positioningStatement && (
          <section
            id="positioning"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.positioning')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.positioningStatement} />
            </div>
          </section>
        )}

        {/* Self-Understanding */}
        {brand.selfUnderstanding && (
          <section
            id="self-understanding"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.selfUnderstanding')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.selfUnderstanding} />
            </div>
          </section>
        )}

        {/* Brand Promise */}
        {brand.brandPromise && (
          <section
            id="brand-promise"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.brandPromise')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.brandPromise} />
            </div>
          </section>
        )}

        {/* Unique Value Proposition */}
        {brand.uniqueValueProposition && (
          <section id="uvp" className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0">
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.uniqueValueProposition')}
            </h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.uniqueValueProposition} />
            </div>
          </section>
        )}

        {/* Goals */}
        {brand.goals && brand.goals.length > 0 && (
          <section id="goals" className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0">
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.goals')}
            </h2>
            <ol className="space-y-3">
              {brand.goals.map((goal, index) => (
                <li key={index} className="rounded-lg border bg-card p-4">
                  <div className="flex gap-3">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                      style={{
                        backgroundColor:
                          'var(--brand-primary-muted, color-mix(in oklch, var(--primary) 15%, transparent))',
                        color: 'var(--brand-primary, var(--primary))',
                      }}
                    >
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
          <section
            id="brand-essence"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.brandEssence')}
            </h2>
            <blockquote
              className="rounded-lg border-l-4 px-8 py-10"
              style={{
                borderLeftColor: 'var(--brand-primary, var(--primary))',
                background:
                  'var(--brand-primary-muted, color-mix(in oklch, var(--primary) 5%, transparent))',
              }}
            >
              <p
                className="text-4xl font-bold italic tracking-tight md:text-5xl"
                style={{ color: 'var(--brand-primary, var(--primary))' }}
              >
                {brand.brandEssence}
              </p>
            </blockquote>
          </section>
        )}

        {/* Taglines */}
        {brand.taglines && brand.taglines.length > 0 && (
          <section
            id="taglines"
            className="border-b border-border/30 pb-10 last:border-b-0 last:pb-0"
          >
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('identity.taglines')}
            </h2>
            <div className="space-y-0 divide-y divide-border/40">
              {brand.taglines.map((item, index) => {
                const isPrimary = item.context === 'primary'
                return (
                  <div key={index} className="py-6 first:pt-0">
                    <div className="flex items-start justify-between gap-4">
                      <p
                        className={
                          isPrimary
                            ? 'text-2xl font-semibold tracking-tight md:text-3xl'
                            : 'text-xl font-medium'
                        }
                      >
                        {item.tagline}
                      </p>
                      {item.context && (
                        <span
                          className="mt-1 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={
                            isPrimary
                              ? {
                                  backgroundColor:
                                    'var(--brand-primary-muted, color-mix(in oklch, var(--primary) 15%, transparent))',
                                  color: 'var(--brand-primary, var(--primary))',
                                }
                              : {
                                  backgroundColor: 'var(--muted)',
                                  color: 'var(--muted-foreground)',
                                }
                          }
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
