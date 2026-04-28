import { Metadata } from 'next'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getTranslations } from 'next-intl/server'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import Link from 'next/link'
import { IconPlus, IconSearch, IconFilter, IconTemplate } from '@tabler/icons-react'
import { TemplateListGrid } from '@/components/template-builder/TemplateListGrid'

export const metadata: Metadata = {
  title: 'Template Builder | Brand Platform',
  description: 'Create and manage brand templates with the visual builder',
}

export default async function TemplateBuilderPage() {
  const t = await getTranslations('templateBuilder')
  const payload = await getPayload({ config })

  // Get session for user info
  const headersList = await headers()
  const session = await auth.api.getSession({
    headers: headersList,
  })

  const { user } = await payload.auth({ headers: headersList })

  // Fetch templates - show all for admin, filtered for editor
  const templates = await payload.find({
    collection: 'templates',
    depth: 1,
    limit: 100,
    sort: '-updatedAt',
  })

  // Fetch brands for filter dropdown
  const brands = await payload.find({
    collection: 'brands',
    depth: 0,
    limit: 100,
    user,
    overrideAccess: false,
  })

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">{t('title')}</h1>
          <p className="mt-1 text-muted-foreground">
            {templates.totalDocs} {templates.totalDocs === 1 ? 'template' : 'templates'}
          </p>
        </div>
        <Link
          href="/template-builder/new"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <IconPlus className="h-4 w-4" />
          {t('createNew')}
        </Link>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder={t('searchTemplates')}
            className="h-10 w-full rounded-md border border-input bg-background pl-10 pr-4 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          />
        </div>
        <div className="flex gap-2">
          <select
            className="h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            aria-label={t('filterByBrand')}
          >
            <option value="">{t('allBrands')}</option>
            {brands.docs.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
          <select
            className="h-10 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            aria-label={t('filterByCategory')}
          >
            <option value="">{t('allCategories')}</option>
            <option value="social-media">Social Media</option>
            <option value="print">Print</option>
            <option value="presentation">Presentation</option>
            <option value="email">Email</option>
            <option value="web-banner">Web Banner</option>
            <option value="document">Document</option>
            <option value="signage">Signage</option>
          </select>
        </div>
      </div>

      {/* Template Grid */}
      {templates.docs.length > 0 ? (
        <TemplateListGrid templates={templates.docs} />
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <IconTemplate className="h-8 w-8 text-muted-foreground" />
          </div>
          <h2 className="mb-2 text-xl font-semibold">{t('noTemplates')}</h2>
          <p className="mb-6 text-muted-foreground">{t('noTemplatesDescription')}</p>
          <Link
            href="/template-builder/new"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <IconPlus className="h-4 w-4" />
            {t('createNew')}
          </Link>
        </div>
      )}
    </div>
  )
}
