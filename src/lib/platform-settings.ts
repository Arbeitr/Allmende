import { getPayload } from 'payload'
import config from '@payload-config'
import { revalidateTag, unstable_cache } from 'next/cache'
import type { PlatformSetting } from '@/payload-types'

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
  return payload.findGlobal({ slug: 'platform-settings' })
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
 * Helper that resolves nullable booleans to a definite boolean using safe defaults.
 */
export function resolveSettings(settings: PlatformSetting): {
  wordpressSsoEnabled: boolean
  templateBuilderEnabled: boolean
  yunohostSsoEnabled: boolean
} {
  return {
    wordpressSsoEnabled: Boolean(settings.wordpressSsoEnabled ?? DEFAULTS.wordpressSsoEnabled),
    templateBuilderEnabled: Boolean(
      settings.templateBuilderEnabled ?? DEFAULTS.templateBuilderEnabled,
    ),
    yunohostSsoEnabled: Boolean(settings.yunohostSsoEnabled ?? DEFAULTS.yunohostSsoEnabled),
  }
}

export type ResolvedPlatformSettings = ReturnType<typeof resolveSettings>
