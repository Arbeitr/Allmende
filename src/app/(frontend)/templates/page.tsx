import { getPayload } from 'payload'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { IconX } from '@tabler/icons-react'
import { TemplateGrid } from './TemplateGrid'
import { TemplateFilters } from './TemplateFilters'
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

  // If brand slug provided, get the brand ID for filtering
  let brandId: number | null = null
  let brandName: string | null = null
  
  if (brandSlug) {
    const brands = await payload.find({
      collection: 'brands',
      where: { slug: { equals: brandSlug } },
      limit: 1,
    })
    if (brands.docs[0]) {
      brandId = brands.docs[0].id
      brandName = brands.docs[0].name
    }
  }

  // Build combined filter
  const filters: Where['and'] = [
    { status: { equals: 'published' } },
  ]
  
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
  const clearBrandUrl = category && category !== 'all' 
    ? `/templates?category=${category}`
    : '/templates'

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">
          {t('description')}
        </p>
        
        {/* Brand filter indicator */}
        {brandName && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm">
            <span>
              {t('filteringBy')} <strong>{brandName}</strong>
            </span>
            <Link
              href={clearBrandUrl}
              className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-primary hover:bg-primary/30"
            >
              <IconX className="h-3 w-3" />
            </Link>
          </div>
        )}
      </div>

      <TemplateFilters 
        categories={categories} 
        selectedCategory={category || 'all'} 
      />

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
