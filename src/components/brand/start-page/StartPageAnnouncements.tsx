import { getTranslations } from 'next-intl/server'
import { IconInfoCircle, IconAlertTriangle, IconCircleCheck } from '@tabler/icons-react'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import { RichText } from '@/components/RichText'
import type { Brand } from '@/payload-types'

const typeConfig = {
  info: { icon: IconInfoCircle, className: '' },
  warning: {
    icon: IconAlertTriangle,
    className:
      'border-yellow-500/50 bg-yellow-50 text-yellow-900 dark:bg-yellow-950/30 dark:text-yellow-200',
  },
  success: {
    icon: IconCircleCheck,
    className:
      'border-green-500/50 bg-green-50 text-green-900 dark:bg-green-950/30 dark:text-green-200',
  },
} as const

interface StartPageAnnouncementsProps {
  brand: Brand
}

export async function StartPageAnnouncements({ brand }: StartPageAnnouncementsProps) {
  const t = await getTranslations('startPage')
  const config = brand.startPageAnnouncements
  if (!config?.enabled) return null

  const activeItems = config.items?.filter((item) => item.active) ?? []

  if (activeItems.length === 0) {
    return (
      <section className="container py-6">
        <p className="text-center text-sm text-muted-foreground">{t('noAnnouncements')}</p>
      </section>
    )
  }

  return (
    <section className="container py-6">
      <div className="flex flex-col gap-4">
        {activeItems.map((item, i) => {
          const { icon: Icon, className } = typeConfig[item.type || 'info']
          return (
            <Alert key={i} className={className}>
              <Icon className="h-4 w-4" />
              <AlertTitle>{item.title}</AlertTitle>
              {item.content && (
                <AlertDescription>
                  <RichText content={item.content} />
                </AlertDescription>
              )}
            </Alert>
          )
        })}
      </div>
    </section>
  )
}
