import { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { headers } from 'next/headers'
import { Suspense } from 'react'
import { getPayload } from 'payload'
import config from '@payload-config'
import { isSuperAdmin as hasSuperAdminRole } from '@/lib/access/roles'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { getBuildInfo } from '@/lib/version'
import { UpdateNotice } from './UpdateNotice'

export const metadata: Metadata = {
  title: 'Admin Dashboard | Brand Platform',
  description: 'Admin dashboard for managing users and system settings',
}

/**
 * Admin Dashboard Overview Page
 *
 * Shows quick stats and links to admin functions.
 * The actual role checking is done in the layout.
 */
export default async function AdminPage() {
  const t = await getTranslations('dashboard')
  const rawSettings = await getPlatformSettings()
  const { wordpressSsoEnabled, yunohostSsoEnabled } = resolveSettings(rawSettings)

  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers: await headers() })
  const isSuperAdmin = hasSuperAdminRole(user)
  const { version, commit } = getBuildInfo()

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {/* Streamed, so a slow GitHub never delays the dashboard */}
      {isSuperAdmin && (
        <Suspense fallback={null}>
          <UpdateNotice />
        </Suspense>
      )}

      {/* Users Card — super-admin only */}
      {isSuperAdmin && (
        <a
          href="/dashboard/users"
          className="rounded-lg border bg-card p-6 transition-colors hover:bg-accent"
        >
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-blue-100 p-3">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-blue-600"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold">{t('userManagement')}</h3>
              <p className="text-sm text-muted-foreground">{t('userManagementDesc')}</p>
            </div>
          </div>
        </a>
      )}

      {/* Payload Admin Card */}
      <a
        href="/admin"
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg border bg-card p-6 transition-colors hover:bg-accent"
      >
        <div className="flex items-center gap-4">
          <div className="rounded-full bg-green-100 p-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-green-600"
            >
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M3 9h18" />
              <path d="M9 21V9" />
            </svg>
          </div>
          <div>
            <h3 className="font-semibold">{t('contentManagement')}</h3>
            <p className="text-sm text-muted-foreground">{t('contentManagementDesc')}</p>
          </div>
        </div>
      </a>

      {/* WordPress SSO Card — super-admin only, shown when feature is enabled */}
      {isSuperAdmin && wordpressSsoEnabled && (
        <a
          href="/dashboard/wordpress-sso"
          className="rounded-lg border bg-card p-6 transition-colors hover:bg-accent"
        >
          {' '}
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-purple-100 p-3">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-purple-600"
              >
                <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2z" />
                <path d="M2 12h20" />
                <path d="M12 2a14.5 14.5 0 0 1 0 20a14.5 14.5 0 0 1 0-20" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold">{t('wordpressSso')}</h3>
              <p className="text-sm text-muted-foreground">{t('wordpressSsoDesc')}</p>
            </div>
          </div>
        </a>
      )}

      {/* OIDC SSO Card — super-admin only, shown when feature is enabled */}
      {isSuperAdmin && yunohostSsoEnabled && (
        <a
          href="/dashboard/yunohost-sso"
          className="rounded-lg border bg-card p-6 transition-colors hover:bg-accent"
        >
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-teal-100 p-3">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-teal-600"
              >
                <rect width="20" height="8" x="2" y="2" rx="2" ry="2" />
                <rect width="20" height="8" x="2" y="14" rx="2" ry="2" />
                <line x1="6" x2="6.01" y1="6" y2="6" />
                <line x1="6" x2="6.01" y1="18" y2="18" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold">{t('yunohostSso')}</h3>
              <p className="text-sm text-muted-foreground">{t('yunohostSsoDesc')}</p>
            </div>
          </div>
        </a>
      )}

      {/* Invitations Card — super-admin only */}
      {isSuperAdmin && (
        <a
          href="/dashboard/invitations"
          className="rounded-lg border bg-card p-6 transition-colors hover:bg-accent"
        >
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-amber-100 p-3">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-amber-600"
              >
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold">{t('invitationManagement')}</h3>
              <p className="text-sm text-muted-foreground">{t('invitationManagementDesc')}</p>
            </div>
          </div>
        </a>
      )}

      {/* Settings & Features Card — super-admin only */}
      {isSuperAdmin && (
        <a
          href="/dashboard/settings"
          className="rounded-lg border bg-card p-6 transition-colors hover:bg-accent"
        >
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-orange-100 p-3">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-orange-600"
              >
                <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
            <div>
              <h3 className="font-semibold">{t('settingsCardTitle')}</h3>
              <p className="text-sm text-muted-foreground">{t('settingsCardDesc')}</p>
            </div>
          </div>
        </a>
      )}

      {isSuperAdmin && (
        <p className="text-sm text-muted-foreground md:col-span-2 lg:col-span-3">
          {t('platformVersion', { version: commit ? `${version} (${commit})` : version })}
        </p>
      )}
    </div>
  )
}
