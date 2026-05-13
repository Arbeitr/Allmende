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

  return <TwoFactorClient setupRequired={setupRequired} setupPw={setupPw} />
}
