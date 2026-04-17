'use client'

import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { SEARCH_TABS, type SearchTab } from '@/lib/search-types'

interface SearchTabsProps {
  activeTab: string
  onTabChange: (tab: SearchTab) => void
  counts: Record<string, number>
}

export function SearchTabs({ activeTab, onTabChange, counts }: SearchTabsProps) {
  const t = useTranslations()
  const totalCount = Object.values(counts).reduce((sum, c) => sum + c, 0)

  return (
    <div className="flex items-center gap-1 overflow-x-auto border-b border-border px-2 pb-1 pt-2 scrollbar-none">
      {SEARCH_TABS.map((tab) => {
        const count = tab.key === 'all' ? totalCount : counts[tab.key] || 0
        const isActive = activeTab === tab.key
        // Hide tabs with 0 results (except "All")
        if (tab.key !== 'all' && count === 0) return null

        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onTabChange(tab)}
            className={cn(
              'flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )}
          >
            {t(tab.labelKey)}
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                isActive ? 'bg-primary-foreground/20' : 'bg-muted',
              )}
            >
              {count}
            </span>
          </button>
        )
      })}
    </div>
  )
}
