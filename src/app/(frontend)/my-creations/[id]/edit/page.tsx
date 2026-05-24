import { getPayload } from 'payload'
import { notFound, redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import config from '@/payload.config'
import { CreationEditor } from './CreationEditor'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'

export const metadata = {
  title: 'Edit Creation - Brand Platform',
}

export default async function CreationEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })

  // Gate: Template Builder feature must be enabled
  const rawSettings = await getPlatformSettings()
  const { templateBuilderEnabled } = resolveSettings(rawSettings)
  if (!templateBuilderEnabled) {
    redirect('/')
  }

  // Check if user is authenticated
  const { user } = await payload.auth({ headers })
  if (!user) {
    redirect('/login?redirect=/my-creations/' + id + '/edit')
  }

  // Fetch creation with full depth
  const creation = await payload.findByID({
    collection: 'user-creations',
    id,
    depth: 3,
  })

  if (!creation) {
    notFound()
  }

  // Verify ownership
  const createdById =
    typeof creation.createdBy === 'object' ? creation.createdBy.id : creation.createdBy

  if (createdById !== user.id && user.role !== 'admin') {
    redirect('/my-creations')
  }

  // Get the source template
  const template =
    typeof creation.template === 'object'
      ? creation.template
      : await payload.findByID({
          collection: 'templates',
          id: creation.template,
          depth: 3,
        })

  // Fetch available color palettes and typography for constraints
  const [colorPalettes, typographySpecs] = await Promise.all([
    payload.find({ collection: 'color-palettes', limit: 100 }),
    payload.find({ collection: 'typography-specs', limit: 100 }),
  ])

  return (
    <CreationEditor
      creation={creation}
      template={template}
      colorPalettes={colorPalettes.docs}
      typographySpecs={typographySpecs.docs}
      userId={String(user.id)}
    />
  )
}
