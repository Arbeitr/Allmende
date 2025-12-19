import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { IconArrowLeft, IconChevronRight } from '@tabler/icons-react'
import { RichText } from '@/components/RichText'
import { ColorPaletteDisplay } from '@/components/brand/ColorPaletteDisplay'
import { TypographyDisplay } from '@/components/brand/TypographyDisplay'
import { LogoGallery } from '@/components/brand/LogoGallery'
import type { Guideline } from '@/payload-types'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const guidelines = await payload.find({
    collection: 'guidelines',
    where: { slug: { equals: slug } },
    limit: 1,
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
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const guidelines = await payload.find({
    collection: 'guidelines',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 3,
  })

  const guideline = guidelines.docs[0]
  if (!guideline) {
    notFound()
  }

  // Get related guidelines - filter out number IDs (unpopulated)
  const relatedGuidelines = (guideline.relatedGuidelines || [])
    .filter((item): item is Guideline => 
      typeof item === 'object' && item !== null && 'title' in item
    )

  return (
    <div className="container py-8">
      {/* Breadcrumb */}
      <nav className="mb-6">
        <Link
          href="/brand"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground"
        >
          <IconArrowLeft className="mr-1 h-4 w-4" />
          {t('backToPortal')}
        </Link>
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
                  <ColorPaletteDisplay palettes={section.colorPaletteRef as any[]} />
                )}

                {/* Typography Section */}
                {section.sectionType === 'typography' && section.typographyRef && (
                  <TypographyDisplay specs={section.typographyRef as any[]} />
                )}

                {/* Logo Gallery Section */}
                {section.sectionType === 'logo-gallery' && section.logoRef && (
                  <LogoGallery logos={section.logoRef as any[]} />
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
                            <p className="text-sm text-muted-foreground">{download.description}</p>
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
              </section>
            ))}
          </div>
        )}

        {/* Related Guidelines */}
        {relatedGuidelines.length > 0 && (
          <aside className="mt-12 border-t pt-8">
            <h3 className="mb-4 font-semibold">Related Guidelines</h3>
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
  )
}
