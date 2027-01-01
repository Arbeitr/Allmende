import { IconCircleArrowUp } from '@tabler/icons-react'
import { getTranslations } from 'next-intl/server'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { getAvailableUpdate } from '@/lib/update-check'

/** Render for super-admins only: it reveals that the server is outdated. */
export async function UpdateNotice() {
  const update = await getAvailableUpdate()
  if (!update) return null
  const t = await getTranslations('dashboard')

  return (
    <Alert className="md:col-span-2 lg:col-span-3">
      <IconCircleArrowUp />
      <AlertTitle>{t('updateAvailable', { version: update.version })}</AlertTitle>
      <AlertDescription>
        <a
          href={update.url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4"
        >
          {t('releaseNotes')}
        </a>
      </AlertDescription>
    </Alert>
  )
}
