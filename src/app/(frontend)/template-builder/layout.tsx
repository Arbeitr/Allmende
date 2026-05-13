'use client'

import { useSession } from '@/lib/auth-client'
import { useTranslations } from 'next-intl'
import { redirect } from 'next/navigation'
import { useEffect } from 'react'
import Link from 'next/link'
import { IconTemplate, IconArrowLeft, IconShieldX } from '@tabler/icons-react'
import { usePlatformSettings } from '@/components/PlatformSettingsProvider'

/**
 * Template Builder Layout with Role Guard
 * 
 * This layout wraps all /template-builder/* routes and ensures only users
 * with "admin" or "editor" roles can access them.
 * 
 * Non-authenticated users are redirected to /login
 * Users without proper role see an access denied message
 * Feature disabled users are redirected to /
 */
export default function TemplateBuilderLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { data: session, isPending } = useSession()
  const t = useTranslations('templateBuilder')
  const { templateBuilderEnabled } = usePlatformSettings()

  useEffect(() => {
    if (!isPending && !session?.user) {
      // Not logged in - redirect to login
      redirect('/login?redirect=/template-builder')
    }
  }, [session, isPending])

  // Feature disabled — redirect to home
  if (!templateBuilderEnabled) {
    redirect('/')
  }

  // Show loading state while checking session
  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">{t('checkingPermissions')}</p>
        </div>
      </div>
    )
  }

  // Check role - must be admin or creator
  const userRole = session?.user?.role
  const hasAccess = userRole === 'admin' || userRole === 'creator'

  if (!hasAccess) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
            <IconShieldX className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="mb-2 text-2xl font-bold">{t('accessDenied')}</h1>
          <p className="mb-6 text-muted-foreground">
            {t('accessDeniedDescription')}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <IconArrowLeft className="h-4 w-4" />
            {t('backToDashboard')}
          </Link>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
