import { getPayload } from 'payload'
import { getTranslations } from 'next-intl/server'
import { headers as getHeaders } from 'next/headers'
import { redirect } from 'next/navigation'
import config from '@/payload.config'
import { TemplateGrid } from './TemplateGrid'
import { TemplateFilters } from './TemplateFilters'
import { ClearBrandFilter } from '@/components/brand/ClearBrandFilter'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import type { Where } from 'payload'

export const metadata = {
  title: 'Template Library - Brand Platform',
  description: 'Browse and customize brand-compliant marketing templates',
}

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string; brand?: string }>
}) {
  const { category, search, brand: brandSlug } = await searchParams
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('templates')
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  // Templates require feature flag
  const { templateBuilderEnabled } = resolveSettings(await getPlatformSettings())
  if (!templateBuilderEnabled) {
    redirect('/')
  }

  // Templates require authentication
  if (!user) {
    redirect('/login')
  }

  // If brand slug provided, get the brand ID for filtering
  let brandId: number | null = null
  let brandName: string | null = null

  if (brandSlug) {
    const brands = await payload.find({
      collection: 'brands',
      where: { slug: { equals: brandSlug } },
      limit: 1,
      user,
      overrideAccess: false,
    })
    if (brands.docs[0]) {
      brandId = brands.docs[0].id
      brandName = brands.docs[0].name
    } else {
      // Fallback: allow unlisted brands accessed via direct URL
      const unlisted = await payload.find({
        collection: 'brands',
        where: {
          and: [{ slug: { equals: brandSlug } }, { accessLevel: { equals: 'unlisted' } }],
        },
        limit: 1,
      })
      if (unlisted.docs[0]) {
        brandId = unlisted.docs[0].id
        brandName = unlisted.docs[0].name
      }
    }
  }

  // Build combined filter
  const filters: Where['and'] = [{ status: { equals: 'published' } }]

  if (category && category !== 'all') {
    filters.push({ category: { equals: category } })
  }

  if (brandId) {
    filters.push({ brand: { equals: brandId } })
  }

  // Fetch templates
  const templates = await payload.find({
    collection: 'templates',
    where: { and: filters },
    limit: 50,
    sort: '-createdAt',
    user,
    overrideAccess: false,
  })

  // Get unique categories for filters
  const categories = [
    { label: t('categories.all'), value: 'all' },
    { label: t('categories.socialMedia'), value: 'social-media' },
    { label: t('categories.print'), value: 'print' },
    { label: t('categories.presentation'), value: 'presentation' },
    { label: t('categories.email'), value: 'email' },
    { label: t('categories.webBanner'), value: 'web-banner' },
    { label: t('categories.document'), value: 'document' },
    { label: t('categories.signage'), value: 'signage' },
  ]

  // Build clear filter URL preserving other params
  const clearBrandUrl =
    category && category !== 'all' ? `/templates?category=${category}` : '/templates'

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('description')}</p>

        {/* Brand filter indicator */}
        {brandName && (
          <ClearBrandFilter
            brandName={brandName}
            clearUrl={clearBrandUrl}
            filteringByLabel={t('filteringBy')}
          />
        )}
      </div>

      <TemplateFilters categories={categories} selectedCategory={category || 'all'} />

      <TemplateGrid templates={templates.docs} />

      {templates.docs.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-lg font-medium">{t('noTemplates')}</p>
          <p className="mt-1 text-muted-foreground">
            {category && category !== 'all'
              ? t('noTemplatesInCategory', { category })
              : t('noTemplatesYet')}
          </p>
        </div>
      )}
    </div>
  )
}
