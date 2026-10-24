import { getPayload } from 'payload'
import type { Where } from 'payload'
import { notFound, redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import {
  IconPalette,
  IconTypography,
  IconPhoto,
  IconMessage,
  IconTarget,
  IconBook,
  IconAccessible,
  IconShield,
  IconFolder,
  IconCamera,
  IconIcons,
  IconLayout,
  IconUser,
  IconMail,
  IconBuilding,
  IconLayoutGrid,
} from '@tabler/icons-react'
import { BrandHero } from '@/components/brand/BrandHero'
import { BrandSectionCard } from '@/components/brand/BrandSectionCard'
import { ColorSwatchThumbnail } from '@/components/brand/ColorSwatchThumbnail'
import { TypographyThumbnail } from '@/components/brand/TypographyThumbnail'
import { IconographyThumbnail } from '@/components/brand/IconographyThumbnail'
import { SidebarNav, type NavSection } from '@/components/brand/SidebarNav'
import { PageToc } from '@/components/brand/PageToc'
import { RichText } from '@/components/RichText'
import type { Media, Guideline, Moodboard } from '@/payload-types'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()
  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${brand.name} - Brand Portal`,
    description: brand.tagline || brand.description || '',
  }
}

export default async function BrandHubPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })
  const isInternalUser =
    user?.role === 'creator' || user?.role === 'admin' || user?.role === 'sub-admin'
  const noPrivateFilter: Where = {
    or: [{ isPrivate: { equals: false } }, { isPrivate: { exists: false } }],
  }

  // Fetch brand by slug with access control
  const brand = await getBrandBySlug({ slug, payload, headers, depth: 2 })

  // If no brand found, try to find a guideline with this slug (backward compatibility)
  if (!brand) {
    const guidelines = await payload.find({
      collection: 'guidelines',
      where: { slug: { equals: slug } },
      limit: 1,
    })

    if (guidelines.docs[0]) {
      redirect(`/brand/guidelines/${slug}`)
    }

    notFound()
  }

  // Fetch related data counts and preview data
  const [
    colorPalettes,
    typographySpecs,
    logoSets,
    imageryGuidelines,
    iconographyGuidelines,
    layoutSystems,
    guidelines,
    moodboards,
  ] = await Promise.all([
    payload.find({
      collection: 'color-palettes',
      where: isInternalUser
        ? { brand: { equals: brand.id } }
        : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
      limit: 50,
      depth: 0,
      user: user ?? undefined,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'typography-specs',
      where: isInternalUser
        ? { brand: { equals: brand.id } }
        : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
      limit: 50,
      depth: 0,
      user: user ?? undefined,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'logo-sets',
      where: isInternalUser
        ? { brand: { equals: brand.id } }
        : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
      limit: 10,
      depth: 2,
      user: user ?? undefined,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'imagery-guidelines',
      where: isInternalUser
        ? { brand: { equals: brand.id } }
        : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
      limit: 1,
      depth: 0,
      user: user ?? undefined,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'iconography-guidelines',
      where: isInternalUser
        ? { brand: { equals: brand.id } }
        : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
      sort: 'createdAt',
      limit: 1,
      depth: 2,
      user: user ?? undefined,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'layout-systems',
      where: isInternalUser
        ? { brand: { equals: brand.id } }
        : { and: [{ brand: { equals: brand.id } }, noPrivateFilter] },
      limit: 1,
      depth: 0,
      user: user ?? undefined,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'guidelines',
      where: {
        and: [{ brand: { equals: brand.id } }, { showInNav: { equals: true } }],
      },
      sort: 'order',
      limit: 100,
      depth: 1,
    }),
    payload.find({
      collection: 'moodboards',
      where: {
        and: [{ brand: { equals: brand.id } }, { status: { equals: 'published' } }],
      },
      depth: 2,
      limit: 1,
    }),
  ])

  // Extract colors for thumbnail preview (all colors, thumbnail handles the cap)
  const previewColors: Array<{ hex: string; name?: string; colorRatio?: number | null }> = []
  for (const palette of colorPalettes.docs) {
    if (palette.colors) {
      for (const color of palette.colors) {
        previewColors.push({ hex: color.hex, name: color.name, colorRatio: color.colorRatio })
      }
    }
  }

  // Get primary logo for logo thumbnail - use SVG or PNG from first logo set
  const firstLogoSet = logoSets.docs[0]
  const primaryLogoMedia = (firstLogoSet?.files?.svg || firstLogoSet?.files?.png) as
    | Media
    | undefined

  // Check what content exists
  const hasIdentityContent =
    brand.vision ||
    brand.values?.length ||
    brand.personality?.length ||
    brand.targetAudience ||
    brand.selfUnderstanding ||
    brand.goals?.length ||
    brand.brandPromise ||
    brand.uniqueValueProposition ||
    brand.brandEssence ||
    brand.taglines?.length
  const hasVoiceContent =
    brand.tonalityMatrix?.length ||
    brand.voiceAttributes?.length ||
    brand.languageGuidelines ||
    brand.internalCommunication ||
    brand.externalCommunication ||
    brand.terminologyGlossary?.length ||
    brand.nameUsage ||
    brand.boilerplateCopy
  const hasAccessibilityContent =
    brand.colorContrastNotes || brand.fontAccessibility || brand.altTextGuidelines
  const hasGovernanceContent = brand.brandContact || brand.usageRights || brand.lastReviewed
  const hasMoodboards = moodboards.docs.length > 0
  const hasImageryContent = imageryGuidelines.docs.length > 0
  const hasIconographyContent = iconographyGuidelines.docs.length > 0
  const hasLayoutsContent = layoutSystems.docs.length > 0

  // Define navigation sections with hrefs for link mode
  const navSections: NavSection[] = [
    {
      id: 'overview',
      label: t('sections.overview'),
      icon: <IconTarget className="h-4 w-4" />,
      href: `/brand/${slug}`,
    },
    ...(hasIdentityContent && !(brand.pageVisibility?.identityPrivate && !user)
      ? [
          {
            id: 'identity',
            label: t('sections.identity'),
            icon: <IconTarget className="h-4 w-4" />,
            href: `/brand/${slug}/identity`,
          },
        ]
      : []),
    ...(colorPalettes.docs.length > 0
      ? [
          {
            id: 'colors',
            label: t('visual.colors'),
            icon: <IconPalette className="h-4 w-4" />,
            href: `/brand/${slug}/colors`,
          },
        ]
      : []),
    ...(typographySpecs.docs.length > 0
      ? [
          {
            id: 'typography',
            label: t('visual.typography'),
            icon: <IconTypography className="h-4 w-4" />,
            href: `/brand/${slug}/typography`,
          },
        ]
      : []),
    ...(logoSets.docs.length > 0
      ? [
          {
            id: 'logos',
            label: t('visual.logos'),
            icon: <IconPhoto className="h-4 w-4" />,
            href: `/brand/${slug}/logos`,
          },
        ]
      : []),
    ...(hasImageryContent
      ? [
          {
            id: 'imagery',
            label: t('visual.imagery'),
            icon: <IconCamera className="h-4 w-4" />,
            href: `/brand/${slug}/imagery`,
          },
        ]
      : []),
    ...(hasIconographyContent
      ? [
          {
            id: 'iconography',
            label: t('visual.iconography'),
            icon: <IconIcons className="h-4 w-4" />,
            href: `/brand/${slug}/iconography`,
          },
        ]
      : []),
    ...(hasLayoutsContent
      ? [
          {
            id: 'layouts',
            label: t('visual.layouts'),
            icon: <IconLayout className="h-4 w-4" />,
            href: `/brand/${slug}/layouts`,
          },
        ]
      : []),
    ...(hasMoodboards
      ? [
          {
            id: 'moodboards',
            label: t('sections.moodboards'),
            icon: <IconLayoutGrid className="h-4 w-4" />,
            href: `/brand/${slug}/moodboards`,
          },
        ]
      : []),
    ...(hasVoiceContent && !(brand.pageVisibility?.voicePrivate && !user)
      ? [
          {
            id: 'voice',
            label: t('sections.voice'),
            icon: <IconMessage className="h-4 w-4" />,
            href: `/brand/${slug}/voice`,
          },
        ]
      : []),
    ...(guidelines.docs.length > 0
      ? [
          {
            id: 'guidelines',
            label: t('sections.guidelines'),
            icon: <IconBook className="h-4 w-4" />,
            href: `/brand/${slug}/guidelines`,
          },
        ]
      : []),
    ...(hasAccessibilityContent && !(brand.pageVisibility?.accessibilityPrivate && !user)
      ? [
          {
            id: 'accessibility',
            label: t('sections.accessibility'),
            icon: <IconAccessible className="h-4 w-4" />,
            href: `/brand/${slug}/accessibility`,
          },
        ]
      : []),
    ...(hasGovernanceContent && !(brand.pageVisibility?.governancePrivate && !user)
      ? [
          {
            id: 'governance',
            label: t('sections.governance'),
            icon: <IconShield className="h-4 w-4" />,
            href: `/brand/${slug}#governance`,
          },
        ]
      : []),
  ]

  const categoryIcons: Record<string, React.ReactNode> = {
    overview: <IconTarget className="h-12 w-12" />,
    logo: <IconPhoto className="h-12 w-12" />,
    colors: <IconPalette className="h-12 w-12" />,
    typography: <IconTypography className="h-12 w-12" />,
    imagery: <IconPhoto className="h-12 w-12" />,
    'voice-tone': <IconMessage className="h-12 w-12" />,
    templates: <IconFolder className="h-12 w-12" />,
    resources: <IconFolder className="h-12 w-12" />,
    contact: <IconBook className="h-12 w-12" />,
  }

  return (
    <div className="container py-8">
      <div className="flex gap-8">
        {/* Sidebar Navigation */}
        <SidebarNav sections={navSections} brandName={brand.name} />

        {/* Main Content */}
        <main className="flex-1 min-w-0">
          {/* Hero Section */}
          <section id="overview">
            <BrandHero brand={brand} />
          </section>

          {/* In-page table of contents (mobile only) */}
          <PageToc sections={navSections} />

          {/* Visual System Cards */}
          {(colorPalettes.docs.length > 0 ||
            typographySpecs.docs.length > 0 ||
            logoSets.docs.length > 0 ||
            hasImageryContent ||
            hasIconographyContent ||
            hasLayoutsContent ||
            hasMoodboards) && (
            <section className="mt-12">
              <h2
                className="mb-6 pl-3 text-2xl font-semibold"
                style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
              >
                {t('sections.visual')}
              </h2>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {/* Colors Card */}
                {colorPalettes.docs.length > 0 && (
                  <BrandSectionCard
                    href={`/brand/${slug}/colors`}
                    title={t('visual.colors')}
                    description={t('hub.colorsDescription')}
                    badge={`${previewColors.length} ${t('hub.colors')}`}
                    thumbnail={<ColorSwatchThumbnail colors={previewColors} maxColors={10} />}
                  />
                )}

                {/* Typography Card */}
                {typographySpecs.docs.length > 0 && (
                  <BrandSectionCard
                    href={`/brand/${slug}/typography`}
                    title={t('visual.typography')}
                    description={t('hub.typographyDescription')}
                    badge={`${typographySpecs.docs.length} ${t('hub.fonts')}`}
                    thumbnail={
                      <TypographyThumbnail
                        specs={typographySpecs.docs.map((s) => ({
                          fontFamily: s.fontFamily,
                          category: s.category,
                          googleFontUrl: s.googleFontUrl,
                        }))}
                      />
                    }
                  />
                )}

                {/* Logos Card */}
                {logoSets.docs.length > 0 && (
                  <BrandSectionCard
                    href={`/brand/${slug}/logos`}
                    title={t('visual.logos')}
                    description={t('hub.logosDescription')}
                    badge={`${logoSets.docs.length} ${t('hub.sets')}`}
                    image={
                      primaryLogoMedia
                        ? {
                            url: primaryLogoMedia.url,
                            sizes: primaryLogoMedia.sizes,
                            alt: primaryLogoMedia.alt || brand.name,
                          }
                        : undefined
                    }
                    icon={<IconPhoto className="h-12 w-12" />}
                  />
                )}

                {/* Imagery Card */}
                {hasImageryContent && (
                  <BrandSectionCard
                    href={`/brand/${slug}/imagery`}
                    title={t('visual.imagery')}
                    description={t('hub.imageryDescription')}
                    thumbnail={
                      <div
                        className="flex h-full w-full items-center justify-center"
                        style={{
                          backgroundColor:
                            'color-mix(in oklch, var(--brand-primary, var(--primary)) 15%, transparent)',
                        }}
                      >
                        <IconCamera
                          className="h-10 w-10 opacity-40"
                          style={{ color: 'var(--brand-primary, var(--primary))' }}
                        />
                      </div>
                    }
                  />
                )}

                {/* Iconography Card */}
                {hasIconographyContent && (
                  <BrandSectionCard
                    href={`/brand/${slug}/iconography`}
                    title={t('visual.iconography')}
                    description={t('hub.iconographyDescription')}
                    thumbnail={
                      <IconographyThumbnail
                        examples={
                          (iconographyGuidelines.docs[0]?.examples ?? []) as Array<{
                            file?: { url?: string | null; alt?: string | null } | null
                          }>
                        }
                      />
                    }
                  />
                )}

                {/* Layouts Card */}
                {hasLayoutsContent && (
                  <BrandSectionCard
                    href={`/brand/${slug}/layouts`}
                    title={t('visual.layouts')}
                    description={t('hub.layoutsDescription')}
                    thumbnail={
                      <div
                        className="flex h-full w-full items-center justify-center"
                        style={{
                          backgroundColor:
                            'color-mix(in oklch, var(--brand-primary, var(--primary)) 15%, transparent)',
                        }}
                      >
                        <IconLayout
                          className="h-10 w-10 opacity-40"
                          style={{ color: 'var(--brand-primary, var(--primary))' }}
                        />
                      </div>
                    }
                  />
                )}

                {/* Moodboards Card */}
                {hasMoodboards && (
                  <BrandSectionCard
                    href={`/brand/${slug}/moodboards`}
                    title={t('sections.moodboards')}
                    description={t('hub.moodboardsDescription')}
                    thumbnail={
                      <div
                        className="flex h-full w-full items-center justify-center"
                        style={{
                          backgroundColor:
                            'color-mix(in oklch, var(--brand-primary, var(--primary)) 15%, transparent)',
                        }}
                      >
                        <IconLayoutGrid
                          className="h-10 w-10 opacity-40"
                          style={{ color: 'var(--brand-primary, var(--primary))' }}
                        />
                      </div>
                    }
                  />
                )}
              </div>
            </section>
          )}

          {/* Brand Content Cards */}
          {(hasIdentityContent || hasVoiceContent) && (
            <section className="mt-12">
              <h2
                className="mb-6 pl-3 text-2xl font-semibold"
                style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
              >
                {t('hub.brandContent')}
              </h2>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {/* Identity Card */}
                {hasIdentityContent && (
                  <BrandSectionCard
                    href={`/brand/${slug}/identity`}
                    title={t('sections.identity')}
                    description={t('hub.identityDescription')}
                    icon={<IconTarget className="h-12 w-12" />}
                  />
                )}

                {/* Voice & Tone Card */}
                {hasVoiceContent && (
                  <BrandSectionCard
                    href={`/brand/${slug}/voice`}
                    title={t('sections.voice')}
                    description={t('hub.voiceDescription')}
                    icon={<IconMessage className="h-12 w-12" />}
                  />
                )}

                {/* Accessibility Card */}
                {hasAccessibilityContent && (
                  <BrandSectionCard
                    href={`/brand/${slug}/accessibility`}
                    title={t('sections.accessibility')}
                    description={t('hub.accessibilityDescription')}
                    icon={<IconAccessible className="h-12 w-12" />}
                  />
                )}
              </div>
            </section>
          )}

          {/* Guidelines Cards */}
          {guidelines.docs.length > 0 && (
            <section className="mt-12">
              <div className="flex items-center justify-between mb-6">
                <h2
                  className="pl-3 text-2xl font-semibold"
                  style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
                >
                  {t('sections.guidelines')}
                </h2>
                <Link
                  href={`/brand/${slug}/guidelines`}
                  className="text-sm hover:underline"
                  style={{ color: 'var(--brand-primary, var(--primary))' }}
                >
                  {t('hub.viewAll')} →
                </Link>
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {guidelines.docs.slice(0, 6).map((guide) => {
                  const featuredImage = guide.featuredImage as Media | undefined
                  return (
                    <BrandSectionCard
                      key={guide.id}
                      href={`/brand/guidelines/${guide.slug}?brand=${slug}`}
                      title={guide.title}
                      description={guide.excerpt || undefined}
                      image={
                        featuredImage
                          ? {
                              url: featuredImage.url,
                              sizes: featuredImage.sizes,
                              alt: featuredImage.alt || guide.title,
                            }
                          : undefined
                      }
                      icon={categoryIcons[guide.category] || <IconBook className="h-12 w-12" />}
                    />
                  )
                })}
              </div>
            </section>
          )}

          {/* Governance Section */}
          {hasGovernanceContent && !(brand.pageVisibility?.governancePrivate && !user) && (
            <section id="governance" className="mt-12">
              <h2
                className="mb-6 pl-3 text-2xl font-semibold"
                style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
              >
                {t('sections.governance')}
              </h2>
              <div className="space-y-8">
                {/* Brand Contact */}
                {(brand.brandContact?.name ||
                  brand.brandContact?.email ||
                  brand.brandContact?.department) && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4">{t('governance.brandContact')}</h3>
                    <div className="rounded-lg border bg-card p-6">
                      <div className="space-y-4">
                        {brand.brandContact?.name && (
                          <div className="flex items-center gap-3">
                            <IconUser className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <div className="text-sm text-muted-foreground">
                                {t('governance.name')}
                              </div>
                              <div className="font-medium">{brand.brandContact.name}</div>
                            </div>
                          </div>
                        )}
                        {brand.brandContact?.email && (
                          <div className="flex items-center gap-3">
                            <IconMail className="h-5 w-5 text-muted-foreground" />
                            <div>
                              <div className="text-sm text-muted-foreground">
                                {t('governance.email')}
                              </div>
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
                  </div>
                )}

                {/* Usage Rights */}
                {brand.usageRights && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4">{t('governance.usageRights')}</h3>
                    <div className="prose prose-neutral dark:prose-invert max-w-none">
                      <RichText content={brand.usageRights} />
                    </div>
                  </div>
                )}

                {/* Last Reviewed */}
                {brand.lastReviewed && (
                  <div>
                    <h3 className="text-lg font-semibold mb-4">{t('governance.lastReviewed')}</h3>
                    <div className="rounded-lg border bg-card p-6">
                      <time className="text-lg font-medium">
                        {new Date(brand.lastReviewed).toLocaleDateString('de-DE', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </time>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Assets Link */}
          <section className="mt-12">
            <h2
              className="mb-6 pl-3 text-2xl font-semibold"
              style={{ borderLeft: '3px solid var(--brand-primary, var(--primary))' }}
            >
              {t('hub.resources')}
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <BrandSectionCard
                href={`/assets?brand=${slug}`}
                title={t('hub.brandAssets')}
                description={t('hub.assetsDescription')}
                icon={<IconFolder className="h-12 w-12" />}
              />
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}
