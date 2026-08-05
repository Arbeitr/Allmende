import { notFound } from 'next/navigation'
import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import type { Metadata } from 'next'
import { RichText } from '@/components/RichText'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { BRAND_COOKIE_NAME } from '@/lib/brand-cookie'
import type { Brand } from '@/payload-types'

type ImprintContent = NonNullable<Brand['footerSettings']>['imprintContent']

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('footer')
  return {
    title: t('imprint'),
  }
}

export default async function ImprintPage() {
  const t = await getTranslations('footer')

  // Resolve imprint content: brand-specific takes priority over platform
  const cookieStore = await cookies()
  const brandSlug = cookieStore.get(BRAND_COOKIE_NAME)?.value ?? null

  let brandImprint: ImprintContent | null = null
  if (brandSlug) {
    try {
      const payload = await getPayload({ config })
      const result = await payload.find({
        collection: 'brands',
        where: { slug: { equals: brandSlug } },
        limit: 1,
        depth: 0,
        select: { footerSettings: true },
        overrideAccess: true,
      })
      brandImprint = result.docs[0]?.footerSettings?.imprintContent ?? null
    } catch {
      // Non-fatal — fall back to platform imprint
    }
  }

  const rawSettings = await getPlatformSettings()
  const { footerSettings } = resolveSettings(rawSettings)
  const platformImprint = footerSettings.imprintContent

  const imprintContent = brandImprint ?? platformImprint

  if (!imprintContent) {
    notFound()
  }

  return (
    <div className="container max-w-screen-md py-12">
      <h1 className="mb-8 text-3xl font-bold tracking-tight">{t('imprint')}</h1>
      <RichText content={imprintContent} className="prose prose-sm dark:prose-invert max-w-none" />
    </div>
  )
}
