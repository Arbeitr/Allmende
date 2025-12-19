import { getPayload } from 'payload'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { TemplateGrid } from './TemplateGrid'
import { TemplateFilters } from './TemplateFilters'

export const metadata = {
  title: 'Template Library - Brand Platform',
  description: 'Browse and customize brand-compliant marketing templates',
}

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>
}) {
  const { category, search } = await searchParams
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('templates')

  // Fetch templates
  const templates = await payload.find({
    collection: 'templates',
    where: {
      and: [
        { status: { equals: 'published' } },
        ...(category && category !== 'all' ? [{ category: { equals: category } }] : []),
      ],
    },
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

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">
          {t('description')}
        </p>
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
