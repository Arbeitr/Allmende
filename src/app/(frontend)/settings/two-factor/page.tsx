import { cookies } from 'next/headers'
import TwoFactorClient from './TwoFactorClient'

export default async function TwoFactorPage({
  searchParams,
}: {
  searchParams: Promise<{ setup_required?: string }>
}) {
  const params = await searchParams
  const setupRequired = params.setup_required === '1'

  let setupPw: string | null = null
  if (setupRequired) {
    const cookieStore = await cookies()
    const pwCookie = cookieStore.get('__Host-yunohost_setup_pw')
    setupPw = pwCookie?.value ?? null
  }

  let pocketIdUrl: string | null = null
  const discoveryUrl = process.env.YUNOHOST_OIDC_DISCOVERY_URL
  if (discoveryUrl) {
    try {
      pocketIdUrl = new URL(discoveryUrl).origin
    } catch {
      // Invalid URL — omit the link
    }
  }

  return (
    <TwoFactorClient setupRequired={setupRequired} setupPw={setupPw} pocketIdUrl={pocketIdUrl} />
  )
}
