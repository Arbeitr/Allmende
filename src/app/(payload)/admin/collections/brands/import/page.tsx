import { getPayload } from 'payload'
import config from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import { redirect } from 'next/navigation'
import { BrandImportView } from '@/components/admin/BrandImportView'
import { isSubAdminOrAbove } from '@/lib/access/roles'

export default async function BrandImportPage() {
  const payload = await getPayload({ config })
  const requestHeaders = await getHeaders()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    redirect('/admin/login')
  }

  if (!isSubAdminOrAbove(user)) {
    return (
      <div style={{ padding: '2rem' }}>
        <p style={{ color: 'var(--theme-error-500, #dc2626)' }}>
          You do not have permission to import brands.
        </p>
      </div>
    )
  }

  return (
    <div style={{ padding: '2rem' }}>
      <BrandImportView />
    </div>
  )
}
