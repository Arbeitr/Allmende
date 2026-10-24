import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { getBrandBySlug } from '@/lib/utils/get-brand-by-slug'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { BrandSectionCard } from '@/components/brand/BrandSectionCard'
import {
  IconTarget,
  IconPhoto,
  IconPalette,
  IconTypography,
  IconMessage,
  IconFolder,
  IconBook,
} from '@tabler/icons-react'
import type { Media } from '@/payload-types'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('sections.guidelines')} - ${brand.name}`,
    description: `${t('hub.guidelinesDescription')} - ${brand.name}`,
  }
}

export default async function GuidelinesIndexPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()

  const brand = await getBrandBySlug({ slug, payload, headers })
  if (!brand) notFound()

  // Fetch all guidelines for this brand
  const guidelines = await payload.find({
    collection: 'guidelines',
    where: {
      and: [{ brand: { equals: brand.id } }, { showInNav: { equals: true } }],
    },
    sort: 'order',
    limit: 100,
    depth: 1,
  })

  if (guidelines.docs.length === 0) notFound()

  const hasVoice =
    brand.tonalityMatrix?.length || brand.voiceAttributes?.length || brand.languageGuidelines
  const hasAccessibility =
    brand.colorContrastNotes ||
    brand.fontAccessibility ||
    brand.altTextGuidelines ||
    brand.inclusiveImageryNotes
  const hasGovernance =
    brand.brandContact?.name || brand.brandContact?.email || brand.usageRights || brand.lastReviewed

  const categoryIcons: Record<string, React.ReactNode> = {
    overview: <IconTarget className="h-12 w-12" />,
    logo: <IconPhoto className="h-12 w-12" />,
    colors: <IconPalette className="h-12 w-12" />,
    typography: <IconTypography className="h-12 w-12" />,
    imagery: <IconPhoto className="h-12 w-12" />,
    'voice-tone': <IconMessage className="h-12 w-12" />,
    templates: <IconFolder className="h-12 w-12" />,
    resources: <IconFolder className="h-12 w-12" />,
    contact: <IconBook className="h-12 w-12" />,
  }

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('sections.guidelines')}
      backLabel={t('backToOverview')}
      prevPage={hasVoice ? { href: `/brand/${slug}/voice`, label: t('sections.voice') } : null}
      nextPage={
        hasAccessibility
          ? { href: `/brand/${slug}/accessibility`, label: t('sections.accessibility') }
          : hasGovernance
            ? { href: `/brand/${slug}/governance`, label: t('sections.governance') }
            : null
      }
    >
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {guidelines.docs.map((guide) => {
          const featuredImage = guide.featuredImage as Media | undefined
          return (
            <BrandSectionCard
              key={guide.id}
              href={`/brand/guidelines/${guide.slug}?brand=${slug}`}
              title={guide.title}
              description={guide.excerpt || undefined}
              image={
                featuredImage
                  ? {
                      url: featuredImage.url,
                      sizes: featuredImage.sizes,
                      alt: featuredImage.alt || guide.title,
                    }
                  : undefined
              }
              icon={categoryIcons[guide.category] || <IconBook className="h-12 w-12" />}
              headingLevel={2}
            />
          )
        })}
      </div>
    </BrandDetailLayout>
  )
}
