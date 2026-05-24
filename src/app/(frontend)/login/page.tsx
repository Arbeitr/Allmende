import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import LoginClient from './LoginClient'

/**
 * Server Component wrapper for the login page.
 * Passes platform settings (like yunohostSsoEnabled) to the client component.
 */
export default async function LoginPage() {
  const rawSettings = await getPlatformSettings()
  const { yunohostSsoEnabled } = resolveSettings(rawSettings)

  return <LoginClient yunohostSsoEnabled={yunohostSsoEnabled} />
}
