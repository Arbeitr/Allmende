import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { IconArrowLeft } from '@tabler/icons-react'
import config from '@/payload.config'
import { BrandLink } from '@/components/brand/BrandLink'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { MoodboardGrid } from '@/components/brand/MoodboardGrid'
import type { Moodboard } from '@/payload-types'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; moodboardId: string }>
}) {
  const { slug, moodboardId } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  try {
    const moodboard = await payload.findByID({
      collection: 'moodboards',
      id: moodboardId,
      depth: 0,
    })
    return {
      title: `${moodboard.name} - ${brand.name}`,
      description: moodboard.description ?? `${t('hub.moodboardsDescription')} - ${brand.name}`,
    }
  } catch {
    return { title: t('notFound') }
  }
}

export default async function MoodboardDetailPage({
  params,
}: {
  params: Promise<{ slug: string; moodboardId: string }>
}) {
  const { slug, moodboardId } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) notFound()

  let moodboard: Moodboard
  try {
    moodboard = (await payload.findByID({
      collection: 'moodboards',
      id: moodboardId,
      depth: 2,
      overrideAccess: false,
      user: undefined,
    })) as Moodboard
  } catch {
    notFound()
  }

  // Ensure moodboard belongs to this brand
  const moodboardBrandId =
    typeof moodboard.brand === 'object' ? moodboard.brand.id : moodboard.brand
  if (moodboardBrandId !== brand.id) notFound()

  // Only show published moodboards
  if (moodboard.status !== 'published') notFound()

  return (
    <div className="min-h-screen bg-[#f4f2ee]">
      {/* Header on the same warm surface */}
      <div className="container pt-8 pb-6">
        <nav className="mb-5" aria-label="Breadcrumb">
          <ol className="flex items-center gap-2 text-sm text-foreground/60">
            <li>
              <BrandLink href="/brand" className="hover:text-foreground">Brand Portal</BrandLink>
            </li>
            <li>/</li>
            <li>
              <BrandLink href={`/brand/${slug}`} className="hover:text-foreground">{brand.name}</BrandLink>
            </li>
            <li>/</li>
            <li className="text-foreground font-medium">{moodboard.name}</li>
          </ol>
        </nav>
        <BrandLink
          href={`/brand/${slug}`}
          className="inline-flex items-center text-sm text-foreground/60 hover:text-foreground mb-5"
        >
          <IconArrowLeft className="mr-1 h-4 w-4" />
          {t('moodboards.backToList')}
        </BrandLink>
        <h1 className="text-3xl font-bold mb-2 text-center">{moodboard.name}</h1>
        {moodboard.description && (
          <p className="text-muted-foreground max-w-prose mt-1">{moodboard.description}</p>
        )}
      </div>

      {/* Grid flush to the container below the header */}
      <div className="container pb-12">
        <MoodboardGrid items={moodboard.items ?? []} />
      </div>
    </div>
  )
}
