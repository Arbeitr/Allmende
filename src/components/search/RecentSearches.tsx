'use client'

import { IconClock, IconX } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'

const STORAGE_KEY = 'brand-platform-recent-searches'
const MAX_RECENT = 10

export function getRecentSearches(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? (JSON.parse(stored) as string[]) : []
  } catch {
    return []
  }
}

export function addRecentSearch(query: string): void {
  if (typeof window === 'undefined' || !query.trim()) return
  try {
    const recent = getRecentSearches().filter((s) => s !== query)
    recent.unshift(query)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recent.slice(0, MAX_RECENT)))
  } catch {
    // Ignore storage errors
  }
}

export function clearRecentSearches(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
}

interface RecentSearchesProps {
  onSelect: (query: string) => void
  recentSearches: string[]
  onClear: () => void
}

export function RecentSearches({ onSelect, recentSearches, onClear }: RecentSearchesProps) {
  const t = useTranslations('search')

  if (recentSearches.length === 0) return null

  return (
    <div className="px-2 py-2">
      <div className="flex items-center justify-between px-2 pb-1.5">
        <span className="text-xs font-medium text-muted-foreground">{t('recentSearches')}</span>
        <button
          type="button"
          onClick={onClear}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <IconX className="h-3 w-3" />
          {t('clearRecent')}
        </button>
      </div>
      {recentSearches.map((query) => (
        <button
          key={query}
          type="button"
          onClick={() => onSelect(query)}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-foreground hover:bg-accent transition-colors"
        >
          <IconClock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="truncate">{query}</span>
        </button>
      ))}
    </div>
  )
}
