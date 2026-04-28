import { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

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

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {/* Users Card */}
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

      {/* WordPress SSO Card */}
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

      {/* Invitations Card */}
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
    </div>
  )
}
