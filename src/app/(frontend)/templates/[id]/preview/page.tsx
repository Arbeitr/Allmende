import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import config from '@/payload.config'
import { TemplatePreview } from './TemplatePreview'

export default async function TemplatePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const payload = await getPayload({ config: await config })

  const template = await payload.findByID({
    collection: 'templates',
    id,
    depth: 2,
  })

  if (!template) {
    notFound()
  }

  return <TemplatePreview template={template} />
}
