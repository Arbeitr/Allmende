import { getPayload } from 'payload'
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
    { label: 'All', value: 'all' },
    { label: 'Social Media', value: 'social-media' },
    { label: 'Print', value: 'print' },
    { label: 'Presentation', value: 'presentation' },
    { label: 'Email', value: 'email' },
    { label: 'Web Banner', value: 'web-banner' },
    { label: 'Document', value: 'document' },
    { label: 'Signage', value: 'signage' },
  ]

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Template Library</h1>
        <p className="mt-2 text-muted-foreground">
          Choose a template to customize with your content while staying on brand.
        </p>
      </div>

      <TemplateFilters 
        categories={categories} 
        selectedCategory={category || 'all'} 
      />

      <TemplateGrid templates={templates.docs} />

      {templates.docs.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-lg font-medium">No templates found</p>
          <p className="mt-1 text-muted-foreground">
            {category && category !== 'all' 
              ? `No templates in the "${category}" category yet.`
              : 'Templates will appear here once created in the admin panel.'}
          </p>
        </div>
      )}
    </div>
  )
}
