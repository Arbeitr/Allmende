'use client'

import { isSubAdminOrAbove, isSuperAdmin } from '@/lib/access/roles'
import { useSession } from '@/lib/auth-client'
import { useTranslations } from 'next-intl'
import { redirect, usePathname } from 'next/navigation'
import { useEffect } from 'react'

// Sub-pages restricted to super-admin only
const SUPER_ADMIN_ONLY_PATHS = [
  '/dashboard/users',
  '/dashboard/invitations',
  '/dashboard/settings',
  '/dashboard/wordpress-sso',
  '/dashboard/yunohost-sso',
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { data: session, isPending } = useSession()
  const t = useTranslations('dashboard')
  const pathname = usePathname()

  useEffect(() => {
    if (!isPending) {
      if (!session?.user) {
        redirect('/login?redirect=/dashboard')
      } else if (!isSubAdminOrAbove(session.user)) {
        redirect('/')
      } else if (
        !isSuperAdmin(session.user) &&
        SUPER_ADMIN_ONLY_PATHS.some((p) => pathname.startsWith(p))
      ) {
        redirect('/dashboard')
      }
    }
  }, [session, isPending, pathname])

  if (isPending) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">{t('checkingPermissions')}</p>
        </div>
      </div>
    )
  }

  if (!session?.user || !isSubAdminOrAbove(session.user)) {
    return null
  }

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>

      {children}
    </div>
  )
}
