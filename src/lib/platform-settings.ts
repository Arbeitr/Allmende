import { getPayload } from 'payload'
import config from '@payload-config'
import { revalidateTag, unstable_cache } from 'next/cache'
import type { PlatformSetting, Media } from '@/payload-types'

const CACHE_TAG = 'platform-settings'

/**
 * Safe defaults used when the global hasn't been saved yet
 * (first boot before an admin has visited the settings page).
 */
const DEFAULTS: Required<
  Pick<PlatformSetting, 'wordpressSsoEnabled' | 'templateBuilderEnabled' | 'yunohostSsoEnabled'>
> = {
  wordpressSsoEnabled: true,
  templateBuilderEnabled: true,
  yunohostSsoEnabled: false,
}

async function fetchPlatformSettings(): Promise<PlatformSetting> {
  const payload = await getPayload({ config })
  return payload.findGlobal({ slug: 'platform-settings', depth: 1 })
}

/**
 * Returns the current platform feature flags, with defaults applied.
 * Result is cached by Next.js and invalidated via revalidatePlatformSettings().
 */
export const getPlatformSettings = unstable_cache(fetchPlatformSettings, [CACHE_TAG], {
  tags: [CACHE_TAG],
  revalidate: false,
})

/**
 * Bust the platform-settings cache. Call this after any update.
 */
export function revalidatePlatformSettings() {
  revalidateTag(CACHE_TAG)
}

/**
 * Helper that resolves nullable booleans to a definite boolean using safe defaults,
 * and extracts whitelabel configuration from relationship fields.
 */
export function resolveSettings(settings: PlatformSetting): {
  wordpressSsoEnabled: boolean
  templateBuilderEnabled: boolean
  yunohostSsoEnabled: boolean
  featuredBrandSlug: string | null
  featuredBrandId: string | number | null
  platformName: string | null
  platformLogoUrl: string | null
  platformLogoUnoptimized: boolean
  footerSettings: {
    copyrightText: string | null
    imprintContent: NonNullable<PlatformSetting['footerSettings']>['imprintContent'] | null
    privacyPolicyUrl: string | null
    footerLinks: { label: string; url: string; id?: string | null }[]
  }
} {
  const featuredBrand = settings.featuredBrand
  const featuredBrandSlug =
    featuredBrand && typeof featuredBrand === 'object' ? (featuredBrand.slug ?? null) : null
  const featuredBrandId =
    featuredBrand && typeof featuredBrand === 'object' ? featuredBrand.id : null

  const platformLogo = settings.platformLogo
  let platformLogoUrl: string | null = null
  let platformLogoUnoptimized = false
  if (platformLogo && typeof platformLogo === 'object') {
    const logo = platformLogo as Media
    // Include updatedAt as a version param so browser cache is busted on logo change
    const v = logo.updatedAt ? new Date(logo.updatedAt).getTime() : ''
    platformLogoUrl = `/api/platform-logo${v ? `?v=${v}` : ''}`
    // SVGs can't be processed by Next.js Image Optimization
    platformLogoUnoptimized = logo.mimeType === 'image/svg+xml'
  }

  return {
    wordpressSsoEnabled: Boolean(settings.wordpressSsoEnabled ?? DEFAULTS.wordpressSsoEnabled),
    templateBuilderEnabled: Boolean(
      settings.templateBuilderEnabled ?? DEFAULTS.templateBuilderEnabled,
    ),
    yunohostSsoEnabled: Boolean(settings.yunohostSsoEnabled ?? DEFAULTS.yunohostSsoEnabled),
    featuredBrandSlug,
    featuredBrandId,
    platformName: settings.platformName ?? null,
    platformLogoUrl: platformLogoUrl ?? null,
    platformLogoUnoptimized,
    footerSettings: {
      copyrightText: settings.footerSettings?.copyrightText ?? null,
      imprintContent: settings.footerSettings?.imprintContent ?? null,
      privacyPolicyUrl: settings.footerSettings?.privacyPolicyUrl ?? null,
      footerLinks: (settings.footerSettings?.footerLinks ?? []) as {
        label: string
        url: string
        id?: string | null
      }[],
    },
  }
}

export type ResolvedPlatformSettings = ReturnType<typeof resolveSettings>
