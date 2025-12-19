import { getPayload } from 'payload'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { IconChevronRight } from '@tabler/icons-react'

export const metadata = {
  title: 'Brand Portal - Brand Platform',
  description: 'Explore brand guidelines, assets, and resources',
}

export default async function BrandPortalPage() {
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  // Fetch published guidelines
  const guidelines = await payload.find({
    collection: 'guidelines',
    where: {
      showInNav: { equals: true },
    },
    sort: 'order',
    limit: 100,
  })

  // Group by category
  const groupedGuidelines = guidelines.docs.reduce((acc, guide) => {
    const category = guide.category || 'other'
    if (!acc[category]) acc[category] = []
    acc[category].push(guide)
    return acc
  }, {} as Record<string, typeof guidelines.docs>)

  const categoryLabels: Record<string, string> = {
    overview: t('categories.overview'),
    logo: t('categories.logo'),
    colors: t('categories.colors'),
    typography: t('categories.typography'),
    imagery: t('categories.imagery'),
    'voice-tone': t('categories.voiceTone'),
    templates: t('categories.templates'),
    resources: t('categories.resources'),
    contact: t('categories.contact'),
  }

  const categoryOrder = ['overview', 'logo', 'colors', 'typography', 'imagery', 'voice-tone', 'templates', 'resources', 'contact']

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">
          {t('description')}
        </p>
      </div>

      {guidelines.docs.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <h3 className="text-lg font-medium">{t('noGuidelines')}</h3>
          <p className="mt-1 text-muted-foreground">
            {t('noGuidelinesDesc')}
          </p>
        </div>
      ) : (
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {categoryOrder.map((category) => {
            const guides = groupedGuidelines[category]
            if (!guides || guides.length === 0) return null

            return (
              <div key={category} className="space-y-3">
                <h2 className="font-semibold text-lg">{categoryLabels[category] || category}</h2>
                <div className="space-y-1">
                  {guides.map((guide) => (
                    <Link
                      key={guide.id}
                      href={`/brand/${guide.slug}`}
                      className="group flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted"
                    >
                      <div>
                        <span className="font-medium">{guide.title}</span>
                        {guide.excerpt && (
                          <p className="mt-0.5 text-sm text-muted-foreground line-clamp-1">
                            {guide.excerpt}
                          </p>
                        )}
                      </div>
                      <IconChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                    </Link>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
