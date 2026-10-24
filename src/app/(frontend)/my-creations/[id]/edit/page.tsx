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

  // Fetch creation; access control limits this to the owner and admins
  const creation = await payload
    .findByID({
      collection: 'user-creations',
      id,
      depth: 3,
      user,
      overrideAccess: false,
    })
    .catch((error) => {
      if ((error as { status?: number })?.status === 404) return null
      throw error
    })

  if (!creation) {
    notFound()
  }

  // Populated template is null/ID when the owner can no longer read it
  const template =
    typeof creation.template === 'object'
      ? creation.template
      : await payload
          .findByID({
            collection: 'templates',
            id: creation.template,
            depth: 3,
            user,
            overrideAccess: false,
          })
          .catch((error) => {
            if ((error as { status?: number })?.status === 404) return null
            throw error
          })

  if (!template) {
    notFound()
  }

  const brandId = typeof template.brand === 'object' ? template.brand?.id : template.brand

  // Fetch available color palettes and typography for constraints, scoped to the template's brand
  const brandFilter = brandId ? { where: { brand: { equals: brandId } } } : {}
  const [colorPalettes, typographySpecs] = await Promise.all([
    payload.find({
      collection: 'color-palettes',
      ...brandFilter,
      limit: 100,
      user,
      overrideAccess: false,
    }),
    payload.find({
      collection: 'typography-specs',
      ...brandFilter,
      limit: 100,
      user,
      overrideAccess: false,
    }),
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
