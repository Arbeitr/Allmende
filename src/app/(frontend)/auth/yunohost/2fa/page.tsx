import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import TotpForm from './TotpForm'

export default async function YunohostTwoFactorPage() {
  const cookieStore = await cookies()
  const pendingCookie = cookieStore.get('__Host-yunohost_pending')

  // UUID v4 format check
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  if (!pendingCookie?.value || !uuidRegex.test(pendingCookie.value)) {
    redirect('/login?yunohost_error=no_session')
  }

  return <TotpForm />
}
