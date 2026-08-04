import Link from 'next/link'
import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { BRAND_COOKIE_NAME } from '@/lib/brand-cookie'
import type { Brand } from '@/payload-types'

type BrandFooterSettings = NonNullable<Brand['footerSettings']>

type FooterLink = { label: string; url: string; id?: string | null }

interface MergedFooterSettings {
  copyrightText: string | null
  hasImprint: boolean
  privacyPolicyUrl: string | null
  links: FooterLink[]
}

async function resolveFooterSettings(): Promise<MergedFooterSettings> {
  const rawSettings = await getPlatformSettings()
  const { footerSettings: platform } = resolveSettings(rawSettings)

  // Try to read active brand from cookie
  const cookieStore = await cookies()
  const brandSlug = cookieStore.get(BRAND_COOKIE_NAME)?.value ?? null

  let brandFooter: BrandFooterSettings | null = null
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
      brandFooter = result.docs[0]?.footerSettings ?? null
    } catch {
      // Non-fatal — fall back to platform settings
    }
  }

  // Merge: brand field-level values override platform; brand links appended after platform links
  const copyrightText = brandFooter?.copyrightText ?? platform.copyrightText
  const imprintContent = brandFooter?.imprintContent ?? platform.imprintContent
  const privacyPolicyUrl = brandFooter?.privacyPolicyUrl ?? platform.privacyPolicyUrl
  const brandLinks: FooterLink[] = brandFooter?.footerLinks ?? []
  const links: FooterLink[] = [...platform.footerLinks, ...brandLinks]

  return {
    copyrightText: copyrightText ?? null,
    hasImprint: Boolean(imprintContent),
    privacyPolicyUrl: privacyPolicyUrl ?? null,
    links,
  }
}

export async function Footer() {
  const t = await getTranslations('footer')
  const { copyrightText, hasImprint, privacyPolicyUrl, links } = await resolveFooterSettings()

  const hasAnyContent =
    copyrightText !== null || hasImprint || privacyPolicyUrl !== null || links.length > 0

  if (!hasAnyContent) return null

  const navLinks: FooterLink[] = [
    ...(hasImprint ? [{ label: t('imprint'), url: '/imprint' }] : []),
    ...(privacyPolicyUrl ? [{ label: t('privacyPolicy'), url: privacyPolicyUrl }] : []),
    ...links,
  ]

  return (
    <footer className="border-t border-border/40 bg-background/95 py-6 text-sm text-muted-foreground">
      <div className="container max-w-screen-2xl">
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
          {copyrightText && <span>{copyrightText}</span>}

          {navLinks.length > 0 && (
            <nav
              aria-label={t('ariaLabel')}
              className="flex flex-wrap items-center gap-x-4 gap-y-1"
            >
              {navLinks.map((link) => {
                const isExternal = link.url.startsWith('http://') || link.url.startsWith('https://')
                return (
                  <Link
                    key={link.url}
                    href={link.url}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    className="hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                )
              })}
            </nav>
          )}
        </div>
      </div>
    </footer>
  )
}
