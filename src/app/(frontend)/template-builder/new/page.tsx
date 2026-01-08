import { Metadata } from 'next'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getTranslations } from 'next-intl/server'
import { TemplateWizard } from '@/components/template-builder/TemplateWizard'

export const metadata: Metadata = {
  title: 'Create Template | Brand Platform',
  description: 'Create a new template with the template wizard',
}

export default async function NewTemplatePage() {
  const t = await getTranslations('templateBuilder.wizard')
  const payload = await getPayload({ config })

  // Fetch brands for the wizard
  const brands = await payload.find({
    collection: 'brands',
    depth: 0,
    limit: 100,
    select: {
      id: true,
      name: true,
      slug: true,
    },
  })

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-8 text-3xl font-bold">{t('title')}</h1>
        <TemplateWizard brands={brands.docs} />
      </div>
    </div>
  )
}
