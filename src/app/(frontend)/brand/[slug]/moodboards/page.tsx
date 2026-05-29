import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import Image from 'next/image'
import Link from 'next/link'
import { IconLayoutGrid } from '@tabler/icons-react'
import config from '@/payload.config'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import type { Moodboard, Media } from '@/payload-types'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('moodboards.title')} - ${brand.name}`,
    description: `${t('hub.moodboardsDescription')} - ${brand.name}`,
  }
}

export default async function MoodboardsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')
  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) notFound()

  const moodboards = await payload.find({
    collection: 'moodboards',
    where: {
      and: [
        { brand: { equals: brand.id } },
        { status: { equals: 'published' } },
      ],
    },
    depth: 1,
    limit: 50,
    sort: '-updatedAt',
  })

  if (moodboards.docs.length === 0) notFound()

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('moodboards.title')}
      backLabel={t('backToOverview')}
    >
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {moodboards.docs.map((moodboard) => (
          <MoodboardListCard
            key={moodboard.id}
            moodboard={moodboard}
            slug={slug}
            itemCountLabel={t('moodboards.itemCount', { count: moodboard.items?.length ?? 0 })}
          />
        ))}
      </div>
    </BrandDetailLayout>
  )
}

function MoodboardListCard({
  moodboard,
  slug,
  itemCountLabel,
}: {
  moodboard: Moodboard
  slug: string
  itemCountLabel: string
}) {
  // First up to 3 image items for the thumbnail strip
  const imageItems = (moodboard.items ?? [])
    .filter((item) => item.itemType === 'image' && item.media && typeof item.media === 'object')
    .slice(0, 3)

  return (
    <Link
      href={`/brand/${slug}/moodboards/${moodboard.id}`}
      className="group rounded-lg border bg-card overflow-hidden transition-all hover:border-primary/50 hover:shadow-md"
    >
      {/* Thumbnail strip */}
      <div className="relative aspect-[3/2] overflow-hidden bg-muted flex">
        {imageItems.length > 0 ? (
          imageItems.map((item, i) => {
            const media = item.media as Media
            return (
              <div
                key={i}
                className="relative flex-1 overflow-hidden"
              >
                <Image
                  src={media.url ?? ''}
                  alt={media.alt ?? ''}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                  sizes="(max-width: 640px) 33vw, (max-width: 1024px) 22vw, 15vw"
                />
              </div>
            )
          })
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            <IconLayoutGrid className="h-12 w-12" />
          </div>
        )}
      </div>

      {/* Card body */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-base leading-tight">{moodboard.name}</h3>
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {itemCountLabel}
          </span>
        </div>
        {moodboard.description && (
          <p className="mt-1.5 text-sm text-muted-foreground line-clamp-2">
            {moodboard.description}
          </p>
        )}
      </div>
    </Link>
  )
}
