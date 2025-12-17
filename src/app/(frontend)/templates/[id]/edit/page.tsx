import { getPayload } from 'payload'
import { notFound, redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import config from '@/payload.config'
import { TemplateEditor } from './TemplateEditor'

export const metadata = {
  title: 'Edit Template - Brand Platform',
}

export default async function TemplateEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })

  // Check if user is authenticated
  const { user } = await payload.auth({ headers })
  if (!user) {
    redirect('/login?redirect=/templates/' + id + '/edit')
  }

  // Fetch template with full depth
  const template = await payload.findByID({
    collection: 'templates',
    id,
    depth: 3,
  })

  if (!template) {
    notFound()
  }

  // Fetch available color palettes and typography for constraints
  const [colorPalettes, typographySpecs] = await Promise.all([
    payload.find({ collection: 'color-palettes', limit: 100 }),
    payload.find({ collection: 'typography-specs', limit: 100 }),
  ])

  return (
    <TemplateEditor
      template={template}
      colorPalettes={colorPalettes.docs}
      typographySpecs={typographySpecs.docs}
      userId={String(user.id)}
    />
  )
}
