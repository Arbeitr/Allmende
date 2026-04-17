'use client'

import { useTranslations } from 'next-intl'

export function SearchFooter() {
  const t = useTranslations('search')

  return (
    <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs text-muted-foreground">
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-border bg-muted px-1 font-mono text-[10px]">↑↓</kbd>
          {t('keyboard.navigate')}
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-border bg-muted px-1 font-mono text-[10px]">↵</kbd>
          {t('keyboard.select')}
        </span>
        <span className="flex items-center gap-1">
          <kbd className="rounded border border-border bg-muted px-1 font-mono text-[10px]">
            esc
          </kbd>
          {t('keyboard.close')}
        </span>
      </div>
    </div>
  )
}
