'use server'

import { getPayload } from 'payload'
import config from '@payload-config'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { revalidatePlatformSettings } from '@/lib/platform-settings'
import { isSuperAdmin } from '@/lib/access/roles'

interface UpdatePlatformSettingsInput {
  wordpressSsoEnabled: boolean
  templateBuilderEnabled: boolean
  yunohostSsoEnabled?: boolean
}

/**
 * Server Action: Update platform feature flags.
 * Admin only. Busts the platform-settings cache on success.
 */
export async function updatePlatformSettings(
  data: UpdatePlatformSettingsInput,
): Promise<{ success: true } | { error: string }> {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session?.user) {
    return { error: 'Unauthorized' }
  }

  if (!isSuperAdmin(session.user)) {
    return { error: 'Forbidden' }
  }

  const payload = await getPayload({ config })

  await payload.updateGlobal({
    slug: 'platform-settings',
    data: {
      wordpressSsoEnabled: data.wordpressSsoEnabled,
      templateBuilderEnabled: data.templateBuilderEnabled,
      ...(data.yunohostSsoEnabled !== undefined && { yunohostSsoEnabled: data.yunohostSsoEnabled }),
    },
  })

  revalidatePlatformSettings()

  return { success: true }
}
