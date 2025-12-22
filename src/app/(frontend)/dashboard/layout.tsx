"use client"

import { useSession } from "@/lib/auth-client"
import { useTranslations } from "next-intl"
import { redirect } from "next/navigation"
import { useEffect } from "react"

/**
 * Dashboard Layout with Role Guard
 * 
 * This layout wraps all /dashboard/* routes and ensures only users
 * with the "admin" role can access them.
 * 
 * Non-authenticated users are redirected to /login
 * Non-admin users are redirected to / with an error
 * 
 * Note: /admin is reserved for Payload CMS admin panel
 */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { data: session, isPending } = useSession()
  const t = useTranslations('dashboard')

  useEffect(() => {
    if (!isPending) {
      if (!session?.user) {
        // Not logged in - redirect to login
        redirect("/login?redirect=/dashboard")
      } else if (session.user.role !== "admin") {
        // Logged in but not admin - redirect home
        redirect("/?error=unauthorized")
      }
    }
  }, [session, isPending])

  // Show loading state while checking session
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

  // Don't render until we confirm user is admin
  if (!session?.user || session.user.role !== "admin") {
    return null
  }

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="text-muted-foreground">
          {t('description')}
        </p>
      </div>
      
      {/* Admin Navigation */}
      <nav className="mb-8 flex gap-4 border-b pb-4">
        <a 
          href="/dashboard" 
          className="text-sm font-medium hover:text-primary"
        >
          {t('overview')}
        </a>
        <a 
          href="/dashboard/users" 
          className="text-sm font-medium hover:text-primary"
        >
          {t('users')}
        </a>
        <a 
          href="/dashboard/data-management" 
          className="text-sm font-medium hover:text-primary"
        >
          {t('dataManagement')}
        </a>
      </nav>

      {children}
    </div>
  )
}
