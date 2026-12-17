import { getPayload } from 'payload'
import type { Where } from 'payload'
import { notFound, redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import type { ReactNode } from 'react'
import { getLocale, getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { isCreatorOrAbove } from '@/lib/access/roles'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { getVisibleBrandPalettes } from '@/lib/utils/get-visible-brand-palettes'
import { resolveBrandAccent } from '@/lib/utils/pick-brand-accent'
import { guidelineHref } from '@/lib/utils/guideline-href'
import {
  IconPalette,
  IconTypography,
  IconPhoto,
  IconMessage,
  IconTarget,
  IconBook,
  IconAccessible,
  IconFolder,
  IconCamera,
  IconIcons,
  IconLayoutGrid,
} from '@tabler/icons-react'
import { BrandHubHero } from '@/components/brand/hub/BrandHubHero'
import { HubGovernanceStrip } from '@/components/brand/hub/HubGovernanceStrip'
import {
  HubTile,
  LogoVisual,
  ColorBlocksVisual,
  TypeSpecimenVisual,
  IconsVisual,
  ImageVisual,
  GridLinesVisual,
  IconVisual,
  WordsVisual,
} from '@/components/brand/hub/HubTiles'
import { getContrastColor } from '@/components/brand/start-page/color-utils'
import type { Media, LogoSet, Moodboard } from '@/payload-types'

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
  const isInternalUser = isCreatorOrAbove(user)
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
    getVisibleBrandPalettes({ payload, brandId: brand.id, user }),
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
      depth: 1,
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
        and: [
          { or: [{ brand: { equals: brand.id } }, { brand: { exists: false } }] },
          // not_equals also matches documents created before showInNav existed (null)
          { showInNav: { not_equals: false } },
        ],
      },
      sort: 'order',
      limit: 100,
      depth: 1,
      user: user ?? undefined,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'moodboards',
      where: {
        and: [{ brand: { equals: brand.id } }, { status: { equals: 'published' } }],
      },
      depth: 2,
      limit: 1,
      user: user ?? undefined,
      overrideAccess: false,
    }),
  ])

  const locale = await getLocale()
  const accentHex = resolveBrandAccent(brand, colorPalettes)
  const onBrandText = accentHex ? getContrastColor(accentHex) : '#ffffff'
  const isHiddenForAnon = (flag?: boolean | null) => Boolean(flag) && !user

  const previewColors = colorPalettes.flatMap((palette) =>
    (palette.colors ?? []).map((c) => ({ hex: c.hex, name: c.name, colorRatio: c.colorRatio })),
  )

  const asMedia = (value: unknown): Media | undefined =>
    value && typeof value === 'object' && (value as Media).url ? (value as Media) : undefined
  const cardUrl = (media?: Media) => media?.sizes?.card?.url || media?.url || undefined
  const logoFile = (set?: LogoSet) => asMedia(set?.files?.svg) ?? asMedia(set?.files?.png)

  const primaryLogoSet =
    logoSets.docs.find((s) => s.variant === 'primary' && s.format === 'full-color') ??
    logoSets.docs[0]
  // A white/reversed logo only reads well if the brand color calls for white text
  const reversedLogo =
    onBrandText === '#ffffff'
      ? logoFile(logoSets.docs.find((s) => s.format === 'white' || s.variant === 'reversed'))
      : undefined
  const chosenLogoId =
    typeof brand.hubHero?.logoSet === 'object' ? brand.hubHero.logoSet?.id : brand.hubHero?.logoSet
  const chosenLogoSet = logoSets.docs.find((s) => s.id === chosenLogoId)
  const chosenLogo = logoFile(chosenLogoSet)
  const tileLogo = chosenLogo ?? reversedLogo ?? logoFile(primaryLogoSet)

  const specimen =
    typographySpecs.docs.find((s) => s.category === 'heading' || s.category === 'display') ??
    typographySpecs.docs[0]

  const imagery = imageryGuidelines.docs[0]
  const imageryImage =
    asMedia(imagery?.goodExamples?.[0]?.image) ??
    asMedia(imagery?.illustrationStyle?.examples?.[0]?.image)

  const icons = (
    (iconographyGuidelines.docs[0]?.examples ?? []) as Array<{ file?: unknown }>
  ).flatMap((example) => {
    const file = asMedia(example.file)
    return file?.url ? [{ url: file.url, alt: file.alt }] : []
  })

  const featuredMoodboard =
    typeof brand.featuredMoodboard === 'object' && brand.featuredMoodboard?.status === 'published'
      ? brand.featuredMoodboard
      : (moodboards.docs[0] as Moodboard | undefined)
  const moodboardImage = asMedia(
    featuredMoodboard?.items?.find((item) => item.itemType === 'image' && asMedia(item.media))
      ?.media,
  )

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
  const hasContact =
    brand.brandContact?.name || brand.brandContact?.email || brand.brandContact?.department

  const showIdentity = hasIdentityContent && !isHiddenForAnon(brand.pageVisibility?.identityPrivate)
  const showVoice = hasVoiceContent && !isHiddenForAnon(brand.pageVisibility?.voicePrivate)
  const showAccessibility =
    hasAccessibilityContent && !isHiddenForAnon(brand.pageVisibility?.accessibilityPrivate)
  const showGovernance =
    (hasContact || brand.lastReviewed) && !isHiddenForAnon(brand.pageVisibility?.governancePrivate)

  const identityWords = brand.brandEssence
    ? [brand.brandEssence]
    : brand.values?.length
      ? brand.values.map((v) => v.title)
      : (brand.personality ?? []).filter((p) => !p.isNot).map((p) => p.trait)
  const voiceWords = (brand.voiceAttributes ?? []).map((a) => a.attribute)

  const categoryIcons: Record<string, ReactNode> = {
    overview: <IconTarget />,
    logo: <IconPhoto />,
    colors: <IconPalette />,
    typography: <IconTypography />,
    imagery: <IconPhoto />,
    'voice-tone': <IconMessage />,
    templates: <IconFolder />,
    resources: <IconFolder />,
    contact: <IconBook />,
  }

  const base = `/brand/${slug}`
  const tiles: Array<{
    key: string
    href: string
    title: string
    meta?: string
    visual: ReactNode
  }> = []

  if (logoSets.docs.length > 0) {
    tiles.push({
      key: 'logos',
      href: `${base}/logos`,
      title: t('visual.logos'),
      meta: `${logoSets.docs.length} ${t('hub.sets')}`,
      visual: tileLogo?.url ? (
        <LogoVisual url={tileLogo.url} alt={tileLogo.alt || brand.name} onBrand={chosenLogo ? chosenLogoSet?.format === 'white' || chosenLogoSet?.variant === 'reversed' : !!reversedLogo} />
      ) : (
        <IconVisual icon={<IconPhoto />} />
      ),
    })
  }
  if (previewColors.length > 0) {
    tiles.push({
      key: 'colors',
      href: `${base}/colors`,
      title: t('visual.colors'),
      meta: `${previewColors.length} ${t('hub.colors')}`,
      visual: <ColorBlocksVisual colors={previewColors} />,
    })
  }
  if (specimen) {
    tiles.push({
      key: 'typography',
      href: `${base}/typography`,
      title: t('visual.typography'),
      meta: `${typographySpecs.docs.length} ${t('hub.fonts')}`,
      visual: (
        <TypeSpecimenVisual
          fontFamily={specimen.fontFamily}
          googleFontUrl={specimen.googleFontUrl}
        />
      ),
    })
  }
  if (imagery) {
    tiles.push({
      key: 'imagery',
      href: `${base}/imagery`,
      title: t('visual.imagery'),
      visual: imageryImage ? (
        <ImageVisual url={cardUrl(imageryImage)!} alt={imageryImage.alt || t('visual.imagery')} />
      ) : (
        <IconVisual icon={<IconCamera />} />
      ),
    })
  }
  if (iconographyGuidelines.docs.length > 0) {
    tiles.push({
      key: 'iconography',
      href: `${base}/iconography`,
      title: t('visual.iconography'),
      visual: icons.length ? <IconsVisual icons={icons} /> : <IconVisual icon={<IconIcons />} />,
    })
  }
  if (layoutSystems.docs.length > 0) {
    tiles.push({
      key: 'layouts',
      href: `${base}/layouts`,
      title: t('visual.layouts'),
      visual: <GridLinesVisual />,
    })
  }
  if (featuredMoodboard) {
    tiles.push({
      key: 'moodboards',
      href: `${base}/moodboards`,
      title: t('sections.moodboards'),
      visual: moodboardImage ? (
        <ImageVisual
          url={cardUrl(moodboardImage)!}
          alt={moodboardImage.alt || featuredMoodboard.name}
        />
      ) : (
        <IconVisual icon={<IconLayoutGrid />} />
      ),
    })
  }
  if (showIdentity) {
    tiles.push({
      key: 'identity',
      href: `${base}/identity`,
      title: t('sections.identity'),
      visual: identityWords.length ? (
        <WordsVisual words={identityWords} />
      ) : (
        <IconVisual icon={<IconTarget />} />
      ),
    })
  }
  if (showVoice) {
    tiles.push({
      key: 'voice',
      href: `${base}/voice`,
      title: t('sections.voice'),
      visual: voiceWords.length ? (
        <WordsVisual words={voiceWords} onBrand contrastColor={onBrandText} />
      ) : (
        <IconVisual icon={<IconMessage />} />
      ),
    })
  }
  if (showAccessibility) {
    tiles.push({
      key: 'accessibility',
      href: `${base}/accessibility`,
      title: t('sections.accessibility'),
      visual: <IconVisual icon={<IconAccessible />} />,
    })
  }
  for (const guide of guidelines.docs) {
    const featuredImage = asMedia(guide.featuredImage)
    tiles.push({
      key: `guideline-${guide.id}`,
      href: guidelineHref(guide.slug, guide.brand ? slug : null),
      title: guide.title,
      visual: featuredImage ? (
        <ImageVisual url={cardUrl(featuredImage)!} alt={featuredImage.alt || guide.title} />
      ) : (
        <IconVisual icon={categoryIcons[guide.category] ?? <IconBook />} />
      ),
    })
  }

  return (
    <div className="container mx-auto max-w-6xl py-10 md:py-16">
      <main>
        <BrandHubHero brand={brand} eyebrow={brand.hubHero?.eyebrow || t('hub.welcomeTo')} />

        {tiles.length > 0 && (
          <section id="shortcuts" className="mt-16 scroll-mt-20 border-t pt-10 md:mt-24">
            <h2 className="mb-8 text-2xl font-normal md:text-3xl">{t('hub.brandGuidelines')}</h2>
            <div className="grid gap-x-6 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
              {tiles.map((tile, i) => (
                <HubTile
                  key={tile.key}
                  href={tile.href}
                  title={tile.title}
                  meta={tile.meta}
                  featured={i === 0}
                >
                  {tile.visual}
                </HubTile>
              ))}
            </div>
          </section>
        )}

        {showGovernance && (
          <HubGovernanceStrip
            brand={brand}
            locale={locale}
            labels={{
              contact: t('hub.contact'),
              lastReviewed: t('governance.lastReviewed'),
            }}
          />
        )}
      </main>
    </div>
  )
}
