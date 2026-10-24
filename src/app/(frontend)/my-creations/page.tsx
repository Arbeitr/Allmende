import { getPayload } from 'payload'
import { redirect } from 'next/navigation'
import { headers as getHeaders } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import config from '@/payload.config'
import { CreationsGrid } from './CreationsGrid'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'

export const metadata = {
  title: 'My Creations - Brand Platform',
  description: 'View and manage your saved creations',
}

export default async function MyCreationsPage() {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  const t = await getTranslations('creations')

  // Gate: Template Builder feature must be enabled
  const rawSettings = await getPlatformSettings()
  const { templateBuilderEnabled } = resolveSettings(rawSettings)
  if (!templateBuilderEnabled) {
    redirect('/')
  }

  // Check if user is authenticated
  const { user } = await payload.auth({ headers })
  if (!user) {
    redirect('/login?redirect=/my-creations')
  }

  // Fetch user's creations
  const creations = await payload.find({
    collection: 'user-creations',
    where: {
      createdBy: { equals: user.id },
    },
    depth: 2,
    limit: 50,
    sort: '-updatedAt',
    user,
    overrideAccess: false,
  })

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('description')}</p>
      </div>

      {creations.docs.length > 0 ? (
        <CreationsGrid creations={creations.docs} />
      ) : (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-lg font-medium">{t('noCreations')}</p>
          <p className="mt-1 text-muted-foreground">
            {t.rich('noCreationsDesc', {
              link: (chunks) => (
                <a href="/templates" className="text-primary underline">
                  {chunks}
                </a>
              ),
            })}
          </p>
        </div>
      )}
    </div>
  )
}
