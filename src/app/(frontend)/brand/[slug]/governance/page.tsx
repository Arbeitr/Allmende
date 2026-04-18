import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { RichText } from '@/components/RichText'
import { IconUser, IconMail, IconBuilding } from '@tabler/icons-react'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('sections.governance')} - ${brand.name}`,
    description: `${t('hub.governanceDescription')} - ${brand.name}`,
  }
}

export default async function GovernancePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers, depth: 2 })
  if (!brand) notFound()

  const hasGovernanceContent =
    brand.brandContact?.name || brand.brandContact?.email || brand.usageRights || brand.lastReviewed
  if (!hasGovernanceContent) notFound()

  // Check what other pages exist for prev/next navigation
  const hasAccessibility =
    brand.colorContrastNotes ||
    brand.fontAccessibility ||
    brand.altTextGuidelines ||
    brand.inclusiveImageryNotes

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

  // Determine previous page in navigation order
  const getPrevPage = () => {
    if (hasAccessibility) {
      return { href: `/brand/${slug}/accessibility`, label: t('sections.accessibility') }
    }
    if (guidelines.docs.length > 0) {
      return { href: `/brand/${slug}/guidelines`, label: t('sections.guidelines') }
    }
    if (hasVoice) {
      return { href: `/brand/${slug}/voice`, label: t('sections.voice') }
    }
    return null
  }

  const hasBrandContact =
    brand.brandContact?.name || brand.brandContact?.email || brand.brandContact?.department

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('sections.governance')}
      backLabel={t('backToOverview')}
      prevPage={getPrevPage()}
      nextPage={null}
    >
      <div className="space-y-12">
        {/* Brand Contact */}
        {hasBrandContact && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('governance.brandContact')}</h2>
            <div className="rounded-lg border bg-card p-6">
              <div className="space-y-4">
                {brand.brandContact?.name && (
                  <div className="flex items-center gap-3">
                    <IconUser className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">{t('governance.name')}</div>
                      <div className="font-medium">{brand.brandContact.name}</div>
                    </div>
                  </div>
                )}
                {brand.brandContact?.email && (
                  <div className="flex items-center gap-3">
                    <IconMail className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">{t('governance.email')}</div>
                      <a
                        href={`mailto:${brand.brandContact.email}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {brand.brandContact.email}
                      </a>
                    </div>
                  </div>
                )}
                {brand.brandContact?.department && (
                  <div className="flex items-center gap-3">
                    <IconBuilding className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">
                        {t('governance.department')}
                      </div>
                      <div className="font-medium">{brand.brandContact.department}</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Usage Rights */}
        {brand.usageRights && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('governance.usageRights')}</h2>
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.usageRights} />
            </div>
          </section>
        )}

        {/* Last Reviewed */}
        {brand.lastReviewed && (
          <section>
            <h2 className="text-xl font-semibold mb-4">{t('governance.lastReviewed')}</h2>
            <div className="rounded-lg border bg-card p-6">
              <time className="text-lg font-medium">
                {new Date(brand.lastReviewed).toLocaleDateString('de-DE', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </time>
            </div>
          </section>
        )}
      </div>
    </BrandDetailLayout>
  )
}
