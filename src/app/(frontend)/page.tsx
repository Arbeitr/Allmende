import Link from 'next/link'
import { cookies, headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { IconTemplate, IconBook2, IconPalette, IconArrowRight } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { BRAND_COOKIE_NAME } from '@/lib/brand-cookie'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { StartPageHero } from '@/components/brand/start-page/StartPageHero'
import { StartPageAnnouncements } from '@/components/brand/start-page/StartPageAnnouncements'
import { StartPageQuickLinks } from '@/components/brand/start-page/StartPageQuickLinks'
import { StartPageRecentActivity } from '@/components/brand/start-page/StartPageRecentActivity'
import { MoodboardGrid } from '@/components/brand/MoodboardGrid'
import type { Brand, UserCreation, Moodboard } from '@/payload-types'

export default async function HomePage() {
  const t = await getTranslations('home')
  const tBrand = await getTranslations('brand')
  const payload = await getPayload({ config })
  const headers = await getHeaders()
  const cookieStore = await cookies()

  const { templateBuilderEnabled, featuredBrandSlug } = resolveSettings(await getPlatformSettings())

  // Get current user (may be null for anonymous)
  const { user } = await payload.auth({ headers })

  // Check for selected brand cookie; fall back to admin-configured featured brand
  const brandSlug = cookieStore.get(BRAND_COOKIE_NAME)?.value || featuredBrandSlug || null

  let brand: Brand | null = null
  let brandColor: string | undefined
  let recentCreations: UserCreation[] = []
  let featuredMoodboard: Moodboard | null = null

  if (brandSlug) {
    // Fetch brand with access control enforced
    const brandResult = await payload.find({
      collection: 'brands',
      where: { slug: { equals: brandSlug } },
      limit: 1,
      depth: 1,
      ...(user ? { user, overrideAccess: false } : { overrideAccess: false }),
    })
    brand = brandResult.docs[0] || null
  }

  // Check if any start page widget is enabled
  const hasStartPage =
    brand &&
    (brand.startPageHero?.enabled ||
      brand.startPageAnnouncements?.enabled ||
      brand.startPageQuickLinks?.enabled ||
      brand.startPageRecentActivity?.enabled)

  if (brand && hasStartPage) {
    // Fetch primary color palette for brand theming
    const paletteResult = await payload.find({
      collection: 'color-palettes',
      where: {
        and: [{ brand: { equals: brand.id } }, { type: { equals: 'primary' } }],
      },
      limit: 1,
      depth: 0,
    })
    const palette = paletteResult.docs[0]
    if (palette?.colors?.length) {
      // Use the first color in the primary palette as the brand accent
      brandColor = palette.colors[0].hex
    }

    // Fetch recent activity if enabled and user is authenticated
    if (brand.startPageRecentActivity?.enabled && user) {
      const creationsResult = await payload.find({
        collection: 'user-creations',
        where: {
          'template.brand': { equals: brand.id },
        },
        user,
        overrideAccess: false,
        sort: '-updatedAt',
        limit: brand.startPageRecentActivity.itemCount || 6,
        depth: 1,
      })
      recentCreations = creationsResult.docs
    }

    // Fetch featured moodboard (pinned or first published)
    const featuredMoodboardId = brand.featuredMoodboard
      ? typeof brand.featuredMoodboard === 'object'
        ? brand.featuredMoodboard.id
        : brand.featuredMoodboard
      : null
    const pinnedMoodboard = featuredMoodboardId
      ? await payload
          .findByID({ collection: 'moodboards', id: featuredMoodboardId, depth: 2 })
          .catch(() => null)
      : null
    if (pinnedMoodboard?.status === 'published') {
      featuredMoodboard = pinnedMoodboard as Moodboard
    } else {
      const fallback = await payload.find({
        collection: 'moodboards',
        where: {
          and: [{ brand: { equals: brand.id } }, { status: { equals: 'published' } }],
        },
        depth: 2,
        limit: 1,
      })
      featuredMoodboard = (fallback.docs[0] as Moodboard) ?? null
    }

    // Render brand-adaptive start page
    return (
      <div
        className="flex flex-col"
        style={brandColor ? ({ '--brand-primary': brandColor } as React.CSSProperties) : undefined}
      >
        <StartPageHero brand={brand} brandColor={brandColor} />
        <StartPageAnnouncements brand={brand} />
        <StartPageQuickLinks brand={brand} isAuthenticated={!!user} brandColor={brandColor} />
        {featuredMoodboard && (
          <section className="container py-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-semibold">{featuredMoodboard.name}</h2>
              <a
                href={`/brand/${brandSlug}/moodboards/${featuredMoodboard.id}`}
                className="text-sm text-primary hover:underline"
              >
                {tBrand('moodboards.viewFullBoard')} →
              </a>
            </div>
            <MoodboardGrid items={featuredMoodboard.items ?? []} />
          </section>
        )}
        {user && brand.startPageRecentActivity?.enabled && (
          <StartPageRecentActivity creations={recentCreations} />
        )}
      </div>
    )
  }

  // ---- Static fallback homepage (no brand selected or no config) ----
  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="container flex flex-col items-center justify-center gap-6 pb-8 pt-16 text-center md:pt-24">
        <h1 className="text-3xl font-bold leading-tight tracking-tighter md:text-5xl lg:text-6xl">
          {t('heroTitle')}
          <br />
          <span className="text-primary">{t('heroTitleHighlight')}</span>
        </h1>
        <p className="max-w-[600px] text-lg text-muted-foreground md:text-xl">
          {t('heroDescription')}
        </p>
        <div className="flex flex-col gap-4 sm:flex-row">
          {templateBuilderEnabled && (
            <Button asChild size="lg">
              <Link href="/templates">
                <IconTemplate className="mr-2 h-5 w-5" />
                {t('browseTemplates')}
              </Link>
            </Button>
          )}
          <Button variant="outline" size="lg" asChild>
            <Link href="/brand">
              <IconBook2 className="mr-2 h-5 w-5" />
              {t('viewGuidelines')}
            </Link>
          </Button>
        </div>
      </section>

      {/* Quick Access Cards */}
      <section className="container py-12">
        <div className="grid gap-6 md:grid-cols-3">
          {templateBuilderEnabled && (
            <Card className="group transition-all hover:shadow-lg">
              <CardHeader>
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                  <IconTemplate className="h-6 w-6 text-primary" />
                </div>
                <CardTitle>{t('templateLibrary')}</CardTitle>
                <CardDescription>{t('templateLibraryDesc')}</CardDescription>
              </CardHeader>
              <CardContent>
                <Link
                  href="/templates"
                  className="inline-flex items-center text-sm font-medium text-primary hover:underline"
                >
                  {t('browseTemplatesLink')}
                  <IconArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </CardContent>
            </Card>
          )}

          <Card className="group transition-all hover:shadow-lg">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <IconBook2 className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>{t('brandGuidelines')}</CardTitle>
              <CardDescription>{t('brandGuidelinesDesc')}</CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/brand"
                className="inline-flex items-center text-sm font-medium text-primary hover:underline"
              >
                {t('viewGuidelinesLink')}
                <IconArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </CardContent>
          </Card>

          <Card className="group transition-all hover:shadow-lg">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <IconPalette className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>{t('brandAssets')}</CardTitle>
              <CardDescription>{t('brandAssetsDesc')}</CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href="/assets"
                className="inline-flex items-center text-sm font-medium text-primary hover:underline"
              >
                {t('getAssets')}
                <IconArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="border-t bg-muted/50">
        <div className="container flex flex-col items-center gap-4 py-12 text-center">
          <h2 className="text-2xl font-bold">{t('readyToCreate')}</h2>
          <p className="text-muted-foreground">
            {t.rich('pressToSearch', {
              shortcut: (chunks) => (
                <kbd className="rounded border bg-background px-2 py-1 text-xs font-mono">
                  {chunks}
                </kbd>
              ),
            })}
          </p>
        </div>
      </section>
    </div>
  )
}
