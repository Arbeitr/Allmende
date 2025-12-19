import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { BrandDetailLayout } from '@/components/brand/BrandDetailLayout'
import { TypographyDisplay } from '@/components/brand/TypographyDisplay'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const brands = await payload.find({
    collection: 'brands',
    where: { slug: { equals: slug } },
    limit: 1,
  })

  const brand = brands.docs[0]
  if (!brand) return { title: t('notFound') }

  return {
    title: `${t('visual.typography')} - ${brand.name}`,
    description: `${t('hub.typographyDescription')} - ${brand.name}`,
  }
}

export default async function TypographyPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  // Fetch brand
  const brands = await payload.find({
    collection: 'brands',
    where: { slug: { equals: slug } },
    limit: 1,
  })

  const brand = brands.docs[0]
  if (!brand) notFound()

  // Fetch typography specs for this brand
  const typographySpecs = await payload.find({
    collection: 'typography-specs',
    where: { brand: { equals: brand.id } },
    limit: 50,
    depth: 1,
  })

  if (typographySpecs.docs.length === 0) notFound()

  // Check what other pages exist for prev/next navigation
  const [colorsExist, logosExist] = await Promise.all([
    payload.find({
      collection: 'color-palettes',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
    payload.find({
      collection: 'logo-sets',
      where: { brand: { equals: brand.id } },
      limit: 1,
    }),
  ])

  return (
    <BrandDetailLayout
      brandSlug={slug}
      brandName={brand.name}
      pageTitle={t('visual.typography')}
      backLabel={t('backToOverview')}
      prevPage={colorsExist.docs.length > 0 
        ? { href: `/brand/${slug}/colors`, label: t('visual.colors') }
        : null
      }
      nextPage={logosExist.docs.length > 0 
        ? { href: `/brand/${slug}/logos`, label: t('visual.logos') }
        : null
      }
    >
      <TypographyDisplay specs={typographySpecs.docs} />
    </BrandDetailLayout>
  )
}
