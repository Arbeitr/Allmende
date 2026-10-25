import Image from 'next/image'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { IconClock } from '@tabler/icons-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { UserCreation, Media, Template } from '@/payload-types'

interface StartPageRecentActivityProps {
  creations: UserCreation[]
}

export async function StartPageRecentActivity({ creations }: StartPageRecentActivityProps) {
  const t = await getTranslations('startPage')

  if (creations.length === 0) {
    return (
      <section className="container py-12">
        <h2 className="mb-6 text-2xl font-bold">{t('recentActivity')}</h2>
        <p className="text-center text-sm text-muted-foreground">{t('noRecentActivity')}</p>
      </section>
    )
  }

  return (
    <section className="container py-12">
      <h2 className="mb-6 text-2xl font-bold">{t('recentActivity')}</h2>
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        {creations.map((creation) => {
          const thumbnail = creation.thumbnail as Media | undefined
          const template = creation.template as Template | undefined
          const updatedAt = creation.updatedAt
            ? new Date(creation.updatedAt).toLocaleDateString()
            : ''

          return (
            <Card
              key={creation.id}
              className="group overflow-hidden transition-all hover:shadow-lg"
            >
              {thumbnail?.url ? (
                <div className="relative aspect-video w-full overflow-hidden bg-muted">
                  <Image
                    src={thumbnail.url}
                    alt={creation.name}
                    fill
                    // Optimizer fetches without the user's session; access-controlled media would 403
                    unoptimized
                    className="object-contain p-3 drop-shadow-sm transition-transform group-hover:scale-105"
                  />
                </div>
              ) : (
                <div className="flex aspect-video w-full items-center justify-center bg-muted">
                  <IconClock className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
              <CardHeader className="pb-2">
                <CardTitle className="line-clamp-1 text-base">{creation.name}</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {template?.name && <span>{template.name}</span>}
                  {updatedAt && (
                    <>
                      <span>·</span>
                      <span>{updatedAt}</span>
                    </>
                  )}
                </div>
                {creation.status && (
                  <Badge variant={creation.status === 'final' ? 'default' : 'secondary'}>
                    {creation.status}
                  </Badge>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
