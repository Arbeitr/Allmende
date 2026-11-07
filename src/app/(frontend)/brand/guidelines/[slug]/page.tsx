import { getPayload } from 'payload'
import { notFound, permanentRedirect, redirect } from 'next/navigation'
import Link from 'next/link'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { IconChevronLeft } from '@tabler/icons-react'
import { GuidelineView } from '@/components/brand/GuidelineView'
import { guidelineHref } from '@/lib/utils/guideline-href'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  const guidelines = await payload.find({
    collection: 'guidelines',
    where: { slug: { equals: slug } },
    limit: 1,
    user: user ?? undefined,
    overrideAccess: false,
  })

  const guideline = guidelines.docs[0]
  if (!guideline) return { title: t('notFound') }

  return {
    title: `${guideline.title} - Brand Portal`,
    description: guideline.excerpt || '',
  }
}

export default async function GuidelinePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('brand')

  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  const guidelines = await payload.find({
    collection: 'guidelines',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 3,
    user: user ?? undefined,
    overrideAccess: false,
  })

  const guideline = guidelines.docs[0]
  if (!guideline) {
    // Restricted (visibility gate) rather than missing → send anonymous users to login
    if (!user) {
      const unrestricted = await payload.find({
        collection: 'guidelines',
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 1,
      })
      const hidden = unrestricted.docs[0]
      if (hidden) {
        const hiddenBrandSlug = typeof hidden.brand === 'object' ? hidden.brand?.slug : null
        redirect(`/login?redirect=${encodeURIComponent(guidelineHref(slug, hiddenBrandSlug))}`)
      }
    }
    notFound()
  }

  const guidelineBrand = typeof guideline.brand === 'object' ? guideline.brand : null
  if (guidelineBrand?.slug) {
    permanentRedirect(guidelineHref(guideline.slug, guidelineBrand.slug))
  }

  return (
    <div className="container py-8">
      <nav className="mb-8" aria-label="Breadcrumb">
        <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <li>
            <Link
              href="/brand"
              className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
            >
              <IconChevronLeft className="h-3.5 w-3.5" />
              {t('backToPortal')}
            </Link>
          </li>
          <li>/</li>
          <li className="font-medium text-foreground">{guideline.title}</li>
        </ol>
      </nav>
      <h1 className="mb-8 text-3xl font-bold">{guideline.title}</h1>
      <GuidelineView guideline={guideline} />
    </div>
  )
}
