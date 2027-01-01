'use client'

import { useLocale } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { locales, localeNames, type Locale } from '@/i18n/config'
import { cn } from '@/lib/utils'

// Set cookie with 1 year expiry
function setLocaleCookie(locale: Locale) {
  document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`
}

export function LanguageToggle() {
  const locale = useLocale() as Locale
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const handleLocaleChange = (newLocale: Locale) => {
    if (newLocale === locale) return

    setLocaleCookie(newLocale)

    startTransition(() => {
      router.refresh()
    })
  }

  return (
    <div className={cn(
      "flex items-center rounded-md border bg-muted/50 p-0.5 text-xs font-medium",
      isPending && "opacity-50 pointer-events-none"
    )}>
      {locales.map((loc) => (
        <button
          key={loc}
          onClick={() => handleLocaleChange(loc)}
          className={cn(
            "px-2 py-1 rounded transition-colors",
            locale === loc 
              ? "bg-background text-foreground shadow-sm" 
              : "text-muted-foreground hover:text-foreground"
          )}
          disabled={isPending}
          title={localeNames[loc]}
        >
          {loc.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
