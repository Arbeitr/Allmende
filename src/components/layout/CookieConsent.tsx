'use client'

import { useState, useSyncExternalStore } from 'react'
import { useTranslations } from 'next-intl'

const CONSENT_KEY = 'cookie-consent'

// Only this component writes the key, so there is nothing to subscribe to
const subscribe = () => () => {}

export function CookieConsent() {
  const [dismissed, setDismissed] = useState(false)
  const needsConsent = useSyncExternalStore(
    subscribe,
    () => !localStorage.getItem(CONSENT_KEY),
    () => false,
  )
  const t = useTranslations('cookieNotice')

  function dismiss() {
    localStorage.setItem(CONSENT_KEY, 'acknowledged')
    setDismissed(true)
  }

  if (!needsConsent || dismissed) return null

  return (
    <div
      role="dialog"
      aria-label="Cookie notice"
      className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background p-4 shadow-lg"
    >
      <div className="mx-auto flex max-w-4xl flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {t('message')}
        </p>
        <button
          onClick={dismiss}
          className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:opacity-90"
        >
          {t('ok')}
        </button>
      </div>
    </div>
  )
}
