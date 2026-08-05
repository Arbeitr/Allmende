import { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import { TemplateBuilderClient } from '@/components/template-builder/TemplateBuilderClient'
import type { Brand, ColorPalette, TypographySpec, LogoSet } from '@/payload-types'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const payload = await getPayload({ config })

  try {
    const template = await payload.findByID({
      collection: 'templates',
      id,
      depth: 0,
    })

    return {
      title: `${template.name} | Template Builder`,
      description: `Edit ${template.name} in the visual template builder`,
    }
  } catch {
    return {
      title: 'Template Builder | Brand Platform',
    }
  }
}

export default async function TemplateBuilderPage({ params }: Props) {
  const { id } = await params
  const payload = await getPayload({ config })

  // Fetch template with brand relationship
  let template
  try {
    template = await payload.findByID({
      collection: 'templates',
      id,
      depth: 1,
    })
  } catch {
    notFound()
  }

  if (!template) {
    notFound()
  }

  const brand = template.brand as Brand | null

  // Fetch all brands for settings dialog
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) {
    redirect('/login')
  }

  const brandsResult = await payload.find({
    collection: 'brands',
    depth: 1,
    limit: 100,
    user,
    overrideAccess: false,
  })
  const brands = brandsResult.docs

  // Fetch brand assets if brand exists
  let colorPalettes: ColorPalette[] = []
  let typographySpecs: TypographySpec[] = []
  let logoSets: LogoSet[] = []

  if (brand) {
    const [colorsResult, typographyResult, logosResult] = await Promise.all([
      payload.find({
        collection: 'color-palettes',
        where: { brand: { equals: brand.id } },
        depth: 1,
        limit: 100,
      }),
      payload.find({
        collection: 'typography-specs',
        where: { brand: { equals: brand.id } },
        depth: 1,
        limit: 100,
      }),
      payload.find({
        collection: 'logo-sets',
        where: { brand: { equals: brand.id } },
        depth: 2,
        limit: 100,
      }),
    ])

    colorPalettes = colorsResult.docs
    typographySpecs = typographyResult.docs
    logoSets = logosResult.docs
  }

  return (
    <TemplateBuilderClient
      template={template}
      brand={brand}
      brands={brands}
      colorPalettes={colorPalettes}
      typographySpecs={typographySpecs}
      logoSets={logoSets}
    />
  )
}
