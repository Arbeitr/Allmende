import { getPayload } from 'payload'
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { IconChevronLeft, IconChevronRight, IconDownload } from '@tabler/icons-react'
import { RichText } from '@/components/RichText'
import { BrandColorsProvider } from '@/components/brand/BrandColorsProvider'
import { buildBrandColorMap, resolveRelationId } from '@/lib/lexical/brandColor/shared'
import { getVisibleBrandPalettes } from '@/lib/utils/get-visible-brand-palettes'
import { ColorPaletteDisplay } from '@/components/brand/ColorPaletteDisplay'
import { TypographyDisplay } from '@/components/brand/TypographyDisplay'
import { LogoGallery } from '@/components/brand/LogoGallery'
import { PersonalityTraits } from '@/components/brand/PersonalityTraits'
import { TonalityMatrix } from '@/components/brand/TonalityMatrix'
import { ImageryDisplay } from '@/components/brand/ImageryDisplay'
import { IconographyDisplay } from '@/components/brand/IconographyDisplay'
import { ImageCarousel } from '@/components/brand/ImageCarousel'
import { LayoutSystemDisplay } from '@/components/brand/LayoutSystemDisplay'
import type {
  Brand,
  DownloadableAsset,
  Guideline,
  IconographyGuideline,
  ImageryGuideline,
  LayoutSystem,
  Media,
} from '@/payload-types'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  const guidelines = await payload.find({
    collection: 'guidelines',
    where: { slug: { equals: slug } },
    limit: 1,
    user: user ?? undefined,
    overrideAccess: false,
  })

  const guideline = guidelines.docs[0]
  if (!guideline) return { title: t('notFound') }

  return {
    title: `${guideline.title} - Brand Portal`,
    description: guideline.excerpt || '',
  }
}

export default async function GuidelinePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ brand?: string }>
}) {
  const [{ slug }, { brand: brandSlug }] = await Promise.all([params, searchParams])
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const tAssets = await getTranslations('assets')

  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  const guidelines = await payload.find({
    collection: 'guidelines',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 3,
    user: user ?? undefined,
    overrideAccess: false,
  })

  const guideline = guidelines.docs[0]
  if (!guideline) {
    // Check if the guideline exists but is restricted (visibility gate)
    // so we can redirect to login rather than showing a generic 404
    if (!user) {
      const unrestricted = await payload.find({
        collection: 'guidelines',
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
      })
      if (unrestricted.docs[0]) {
        const returnUrl = encodeURIComponent(
          `/brand/guidelines/${slug}${brandSlug ? `?brand=${brandSlug}` : ''}`,
        )
        redirect(`/login?redirect=${returnUrl}`)
      }
    }
    notFound()
  }

  // Get related guidelines - filter out number IDs (unpopulated)
  const relatedGuidelines = (guideline.relatedGuidelines || []).filter(
    (item): item is Guideline => typeof item === 'object' && item !== null && 'title' in item,
  )

  const guidelineBrand = typeof guideline.brand === 'object' ? guideline.brand : null
  const guidelineBrandId = resolveRelationId(guideline.brand)
  const brandColors = guidelineBrandId
    ? buildBrandColorMap(
        await getVisibleBrandPalettes({ payload, brandId: guidelineBrandId, user }),
      )
    : {}

  return (
    <BrandColorsProvider colors={brandColors} brandSlug={guidelineBrand?.slug ?? null}>
      <div className="container py-8">
        {/* Breadcrumb */}
        <nav className="mb-8" aria-label="Breadcrumb">
          <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <li>
              <Link
                href={brandSlug ? `/brand/${brandSlug}` : '/brand'}
                className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
              >
                <IconChevronLeft className="h-3.5 w-3.5" />
                {brandSlug && typeof guideline.brand === 'object' && guideline.brand?.name
                  ? guideline.brand.name
                  : t('backToPortal')}
              </Link>
            </li>
            <li>/</li>
            <li className="font-medium text-foreground">{guideline.title}</li>
          </ol>
        </nav>

        <article className="mx-auto max-w-4xl">
          <header className="mb-8">
            <h1 className="text-3xl font-bold">{guideline.title}</h1>
            {guideline.excerpt && (
              <p className="mt-2 text-lg text-muted-foreground">{guideline.excerpt}</p>
            )}
          </header>

          {/* Main content */}
          {guideline.content && (
            <div className="prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={guideline.content} />
            </div>
          )}

          {/* Sections */}
          {guideline.sections && guideline.sections.length > 0 && (
            <div className="mt-12 space-y-12">
              {guideline.sections.map((section, index) => (
                <section
                  key={index}
                  id={section.sectionId || section.sectionTitle?.toLowerCase().replace(/\s+/g, '-')}
                  className="scroll-mt-20"
                >
                  <h2 className="mb-4 text-2xl font-semibold">{section.sectionTitle}</h2>

                  {section.sectionContent && (
                    <div className="prose prose-neutral dark:prose-invert max-w-none mb-6">
                      <RichText content={section.sectionContent} />
                    </div>
                  )}

                  {/* Color Palette Section */}
                  {section.sectionType === 'color-palette' && section.colorPaletteRef && (
                    <ColorPaletteDisplay
                      palettes={section.colorPaletteRef as any[]}
                      headingLevel={3}
                    />
                  )}

                  {/* Typography Section */}
                  {section.sectionType === 'typography' && section.typographyRef && (
                    <TypographyDisplay
                      specs={section.typographyRef as any[]}
                      specimenText={tAssets('sampleText')}
                      headingLevel={3}
                    />
                  )}

                  {/* Logo Gallery Section */}
                  {section.sectionType === 'logo-gallery' && section.logoRef && (
                    <LogoGallery logos={section.logoRef as any[]} headingLevel={3} />
                  )}

                  {/* Downloads Section */}
                  {section.sectionType === 'downloads' && section.downloads && (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {section.downloads.map((download, i) => (
                        <a
                          key={i}
                          href={(download.file as any)?.url}
                          download
                          className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted"
                        >
                          <div>
                            <span className="font-medium">{download.name}</span>
                            {download.description && (
                              <p className="text-sm text-muted-foreground">
                                {download.description}
                              </p>
                            )}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Do & Don't Section */}
                  {section.sectionType === 'do-dont' && section.doDontItems && (
                    <div className="grid gap-6 md:grid-cols-2">
                      <div>
                        <h3 className="mb-4 font-semibold text-emerald-600">Do</h3>
                        <div className="space-y-3">
                          {section.doDontItems
                            .filter((item) => item.type === 'do')
                            .map((item, i) => (
                              <div
                                key={i}
                                className="rounded-lg border-l-4 border-l-emerald-400 bg-emerald-600 p-4"
                              >
                                <p className="text-sm font-medium text-white">{item.description}</p>
                              </div>
                            ))}
                        </div>
                      </div>
                      <div>
                        <h3 className="mb-4 font-semibold text-rose-600">Don&apos;t</h3>
                        <div className="space-y-3">
                          {section.doDontItems
                            .filter((item) => item.type === 'dont')
                            .map((item, i) => (
                              <div
                                key={i}
                                className="rounded-lg border-l-4 border-l-rose-400 bg-rose-600 p-4"
                              >
                                <p className="text-sm font-medium text-white">{item.description}</p>
                              </div>
                            ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Image Carousel Section */}
                  {section.sectionType === 'image-carousel' && section.carouselItems && (
                    <ImageCarousel items={section.carouselItems as any[]} />
                  )}

                  {/* Personality Traits Section */}
                  {section.sectionType === 'personality-traits' &&
                    typeof section.brandRef === 'object' &&
                    section.brandRef !== null &&
                    'personality' in section.brandRef &&
                    Array.isArray((section.brandRef as Brand).personality) && (
                      <PersonalityTraits
                        traits={(section.brandRef as Brand).personality!}
                        headingLevel={3}
                      />
                    )}

                  {/* Tonality Matrix Section */}
                  {section.sectionType === 'tonality-matrix' &&
                    typeof section.brandRef === 'object' &&
                    section.brandRef !== null &&
                    'tonalityMatrix' in section.brandRef &&
                    Array.isArray((section.brandRef as Brand).tonalityMatrix) && (
                      <TonalityMatrix matrix={(section.brandRef as Brand).tonalityMatrix!} />
                    )}

                  {/* Imagery Reference Section */}
                  {section.sectionType === 'imagery-reference' &&
                    section.imageryRef &&
                    typeof section.imageryRef === 'object' &&
                    'id' in (section.imageryRef as object) && (
                      <ImageryDisplay
                        guidelines={[section.imageryRef as ImageryGuideline]}
                        headingLevel={3}
                      />
                    )}

                  {/* Iconography Reference Section */}
                  {section.sectionType === 'iconography-reference' &&
                    section.iconographyRef &&
                    typeof section.iconographyRef === 'object' &&
                    'id' in (section.iconographyRef as object) && (
                      <IconographyDisplay
                        guidelines={[section.iconographyRef as IconographyGuideline]}
                        headingLevel={3}
                      />
                    )}

                  {/* Layout System Section */}
                  {section.sectionType === 'layout-reference' &&
                    section.layoutRef &&
                    typeof section.layoutRef === 'object' &&
                    'id' in (section.layoutRef as object) && (
                      <LayoutSystemDisplay
                        systems={[section.layoutRef as LayoutSystem]}
                        headingLevel={3}
                      />
                    )}

                  {/* Template Gallery Section */}
                  {section.sectionType === 'template-gallery' &&
                    Array.isArray(section.downloadableAssetsRef) &&
                    section.downloadableAssetsRef.length > 0 && (
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {(section.downloadableAssetsRef as DownloadableAsset[])
                          .filter(
                            (asset): asset is DownloadableAsset =>
                              typeof asset === 'object' && 'id' in asset,
                          )
                          .map((asset) => (
                            <div key={asset.id} className="rounded-lg border overflow-hidden">
                              {asset.previewImage &&
                                typeof asset.previewImage === 'object' &&
                                (asset.previewImage as Media).url && (
                                  <img
                                    src={(asset.previewImage as Media).url!}
                                    alt={asset.name}
                                    className="w-full aspect-video object-cover"
                                  />
                                )}
                              <div className="p-4">
                                <h3 className="font-medium mb-2">{asset.name}</h3>
                                {Array.isArray(asset.templateFiles) &&
                                  asset.templateFiles.map(
                                    (file, i) =>
                                      typeof file.file === 'object' &&
                                      file.file !== null &&
                                      (file.file as Media).url && (
                                        <a
                                          key={i}
                                          href={(file.file as Media).url!}
                                          download
                                          className="inline-flex items-center gap-1 text-sm text-primary hover:underline mr-3"
                                        >
                                          <IconDownload className="h-3 w-3" />
                                          {file.format?.toUpperCase() ?? 'Download'}
                                        </a>
                                      ),
                                  )}
                              </div>
                            </div>
                          ))}
                      </div>
                    )}

                  {/* Accessibility Info Section */}
                  {section.sectionType === 'accessibility-info' &&
                    typeof section.brandRef === 'object' &&
                    section.brandRef !== null &&
                    'id' in section.brandRef &&
                    (() => {
                      const brand = section.brandRef as Brand
                      const items = [
                        { label: 'Color Contrast Guidelines', content: brand.colorContrastNotes },
                        { label: 'Font Accessibility', content: brand.fontAccessibility },
                        { label: 'Alt-Text Guidelines', content: brand.altTextGuidelines },
                        { label: 'Inclusive Imagery', content: brand.inclusiveImageryNotes },
                      ].filter((item) => item.content)
                      return items.length > 0 ? (
                        <div className="space-y-6">
                          {items.map((item) => (
                            <div key={item.label}>
                              <h3 className="mb-2 font-semibold text-base">{item.label}</h3>
                              <div className="prose prose-neutral dark:prose-invert max-w-none">
                                <RichText content={item.content} />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null
                    })()}
                </section>
              ))}
            </div>
          )}

          {/* Related Guidelines */}
          {relatedGuidelines.length > 0 && (
            <aside className="mt-12 border-t pt-8">
              <h2 className="mb-4 font-semibold">Related Guidelines</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {relatedGuidelines.map((related) => (
                  <Link
                    key={related.id}
                    href={`/brand/${related.slug}`}
                    className="group flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted"
                  >
                    <span>{related.title}</span>
                    <IconChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                  </Link>
                ))}
              </div>
            </aside>
          )}
        </article>
      </div>
    </BrandColorsProvider>
  )
}
