import { getPayload } from 'payload'
import { notFound, redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import config from '@/payload.config'
import { TemplateEditor } from './TemplateEditor'
import type { Brand } from '@/payload-types'

export const metadata = {
  title: 'Edit Template - Brand Platform',
}

export default async function TemplateEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })

  // Check if user is authenticated
  const { user } = await payload.auth({ headers })
  if (!user) {
    redirect('/login?redirect=/templates/' + id + '/edit')
  }

  // Fetch template with full depth — enforce access control (#13)
  const template = await payload.findByID({
    collection: 'templates',
    id,
    depth: 3,
    overrideAccess: false,
    user,
  })

  if (!template) {
    notFound()
  }

  // Extract brand for filtering palettes/typography (#12)
  const brand = typeof template.brand === 'object' ? (template.brand as Brand) : null

  // Fetch color palettes and typography filtered by template's brand
  const [colorPalettes, typographySpecs] = await Promise.all([
    payload.find({
      collection: 'color-palettes',
      ...(brand ? { where: { brand: { equals: brand.id } } } : {}),
      limit: 100,
    }),
    payload.find({
      collection: 'typography-specs',
      ...(brand ? { where: { brand: { equals: brand.id } } } : {}),
      limit: 100,
    }),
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
