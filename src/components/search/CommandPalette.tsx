'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { IconFileText, IconSearch, IconLoader2 } from '@tabler/icons-react'
import { useBrand } from '@/components/brand/BrandProvider'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { SearchTabs } from '@/components/search/SearchTabs'
import {
  RecentSearches,
  getRecentSearches,
  addRecentSearch,
  clearRecentSearches,
} from '@/components/search/RecentSearches'
import { SearchFooter } from '@/components/search/SearchFooter'
import { ColorResult } from '@/components/search/results/ColorResult'
import { TemplateResult } from '@/components/search/results/TemplateResult'
import { LogoResult } from '@/components/search/results/LogoResult'
import { TypographyResult } from '@/components/search/results/TypographyResult'
import { GuidelineResult } from '@/components/search/results/GuidelineResult'
import { AssetResult } from '@/components/search/results/AssetResult'
import { GenericResult } from '@/components/search/results/GenericResult'
import {
  type SearchResult,
  type SearchResponse,
  type SearchTab,
  CATEGORY_LABELS,
  getSearchResultHref,
} from '@/lib/search-types'
import { cn } from '@/lib/utils'

// Static page items for instant navigation
interface StaticItem {
  id: string
  title: string
  href: string
  keywords: string[]
}

function useStaticItems(): StaticItem[] {
  const t = useTranslations('common')
  const ts = useTranslations('search')
  return useMemo(
    () => [
      {
        id: 'nav-templates',
        title: t('templates'),
        href: '/templates',
        keywords: ['templates', 'designs', 'marketing', 'vorlagen'],
      },
      {
        id: 'nav-brand',
        title: t('brandPortal'),
        href: '/brand',
        keywords: ['brand', 'guidelines', 'portal', 'marke', 'richtlinien'],
      },
      {
        id: 'nav-assets',
        title: t('assets'),
        href: '/assets',
        keywords: ['assets', 'downloads', 'files', 'dateien'],
      },
      {
        id: 'nav-colors',
        title: ts('groups.colors'),
        href: '/brand/colors',
        keywords: ['colors', 'palette', 'hex', 'farben'],
      },
      {
        id: 'nav-typography',
        title: ts('groups.typography'),
        href: '/brand/typography',
        keywords: ['fonts', 'typography', 'text', 'schriften', 'typografie'],
      },
      {
        id: 'nav-logos',
        title: ts('groups.logos'),
        href: '/brand/logos',
        keywords: ['logo', 'brand', 'identity', 'marke'],
      },
    ],
    [t, ts],
  )
}

function filterStaticItems(items: StaticItem[], query: string): StaticItem[] {
  if (!query) return items
  const q = query.toLowerCase()
  return items.filter(
    (item) => item.title.toLowerCase().includes(q) || item.keywords.some((k) => k.includes(q)),
  )
}

type Search = { key: string; docs: SearchResult[] }

const NO_SEARCH: Search = { key: '', docs: [] }

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeTab, setActiveTab] = useState<string>('all')
  // Results of the last finished request, tagged with what was searched for
  const [search, setSearch] = useState<Search>(NO_SEARCH)
  const [recentSearches, setRecentSearches] = useState<string[]>([])
  const [selectedIndex, setSelectedIndex] = useState(0)
  const router = useRouter()
  const t = useTranslations('search')
  const tc = useTranslations('common')
  const { selectedBrandSlug } = useBrand()
  const abortControllerRef = useRef<AbortController | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const staticItems = useStaticItems()

  const searchKey = query.trim() ? JSON.stringify([query, activeTab, selectedBrandSlug]) : ''
  if (!searchKey && search.key) setSearch(NO_SEARCH)
  const results = search.docs
  const isLoading = searchKey !== '' && search.key !== searchKey

  // Start fresh each time the dialog opens
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (open) {
      setRecentSearches(getRecentSearches())
      setQuery('')
      setSearch(NO_SEARCH)
      setActiveTab('all')
      setSelectedIndex(0)
    }
  }

  // Focus input after dialog animation
  useEffect(() => {
    if (!open) return
    const timer = setTimeout(() => inputRef.current?.focus(), 50)
    return () => clearTimeout(timer)
  }, [open])

  // Keyboard shortcut ⌘K / Ctrl+K
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])

  const fetchResults = useCallback(
    (searchQuery: string, tab: string, key: string) => {
      // Cancel previous request
      abortControllerRef.current?.abort()

      const controller = new AbortController()
      abortControllerRef.current = controller

      const params = new URLSearchParams()
      // Query title and description with OR
      params.set('where[or][0][title][like]', searchQuery)
      params.set('where[or][1][description][like]', searchQuery)
      params.set('limit', '30')
      params.set('sort', 'priority')

      // Tab filter
      if (tab !== 'all') {
        params.set('where[doc.relationTo][equals]', tab)
      }

      // Brand filter
      if (selectedBrandSlug) {
        params.set('where[brandSlug][equals]', selectedBrandSlug)
      }

      fetch(`/api/search?${params.toString()}`, { signal: controller.signal })
        .then((res) => {
          if (!res.ok) throw new Error('Search failed')
          return res.json() as Promise<SearchResponse>
        })
        .then((data) => {
          setSearch({ key, docs: data.docs })
          setSelectedIndex(0)
        })
        .catch((err) => {
          if (err instanceof Error && err.name === 'AbortError') return
          setSearch({ key, docs: [] })
        })
    },
    [selectedBrandSlug],
  )

  // Debounced search on query/tab change
  useEffect(() => {
    if (!searchKey) {
      abortControllerRef.current?.abort()
      return
    }
    const timer = setTimeout(() => fetchResults(query, activeTab, searchKey), 250)
    return () => clearTimeout(timer)
  }, [searchKey, query, activeTab, fetchResults])

  // Cleanup on unmount
  useEffect(() => {
    return () => abortControllerRef.current?.abort()
  }, [])

  // Count results by category
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const result of results) {
      const cat = result.doc.relationTo
      counts[cat] = (counts[cat] || 0) + 1
    }
    return counts
  }, [results])

  // Static items filtered by query
  const filteredStaticItems = useMemo(
    () =>
      activeTab === 'all' || activeTab === 'page' ? filterStaticItems(staticItems, query) : [],
    [staticItems, query, activeTab],
  )

  // Group results by collection for display
  const groupedResults = useMemo(() => {
    const groups: Record<string, SearchResult[]> = {}
    for (const result of results) {
      const cat = result.doc.relationTo
      if (!groups[cat]) groups[cat] = []
      groups[cat].push(result)
    }
    return groups
  }, [results])

  // Build flat list of all selectable items for keyboard nav
  const selectableItems = useMemo(() => {
    const items: Array<
      { type: 'static'; item: StaticItem } | { type: 'result'; item: SearchResult }
    > = []
    for (const si of filteredStaticItems) {
      items.push({ type: 'static', item: si })
    }
    for (const result of results) {
      items.push({ type: 'result', item: result })
    }
    return items
  }, [filteredStaticItems, results])

  const handleSelect = useCallback(
    (href: string, searchQuery?: string) => {
      setOpen(false)
      if (searchQuery) addRecentSearch(searchQuery)
      router.push(href)
    },
    [router],
  )

  const handleTabChange = useCallback((tab: SearchTab) => {
    setActiveTab(tab.key)
    setSelectedIndex(0)
  }, [])

  const handleRecentSelect = useCallback((recentQuery: string) => {
    setQuery(recentQuery)
  }, [])

  const handleClearRecent = useCallback(() => {
    clearRecentSearches()
    setRecentSearches([])
  }, [])

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const total = selectableItems.length
      if (!total) return

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((i) => (i + 1) % total)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((i) => (i - 1 + total) % total)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const selected = selectableItems[selectedIndex]
        if (!selected) return
        if (selected.type === 'static') {
          handleSelect(selected.item.href, query)
        } else {
          const href = getSearchResultHref(selected.item, selectedBrandSlug)
          handleSelect(href, query)
        }
      }
    },
    [selectableItems, selectedIndex, handleSelect, query, selectedBrandSlug],
  )

  // Scroll selected item into view
  useEffect(() => {
    if (!listRef.current) return
    const el = listRef.current.querySelector(`[data-index="${selectedIndex}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex])

  const hasQuery = query.trim().length > 0
  const hasResults = results.length > 0 || filteredStaticItems.length > 0
  const tGroups = useTranslations('search.groups')

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="max-w-2xl overflow-hidden p-0 shadow-lg gap-0"
        onKeyDown={handleKeyDown}
      >
        <DialogTitle className="sr-only">{tc('search')}</DialogTitle>
        {/* Search Input */}
        <div className="flex items-center border-b border-border px-3">
          {isLoading ? (
            <IconLoader2 className="mr-2 h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
          ) : (
            <IconSearch className="mr-2 h-4 w-4 shrink-0 opacity-50" />
          )}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tc('searchPlaceholder')}
            className="flex h-12 w-full bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors px-2"
            >
              {t('clear')}
            </button>
          )}
        </div>

        {/* Tabs (only show when there's a query with results) */}
        {hasQuery && hasResults && (
          <SearchTabs activeTab={activeTab} onTabChange={handleTabChange} counts={categoryCounts} />
        )}

        {/* Results area */}
        <div ref={listRef} className="max-h-[400px] overflow-y-auto">
          {/* Recent searches (no query) */}
          {!hasQuery && (
            <>
              <RecentSearches
                onSelect={handleRecentSelect}
                recentSearches={recentSearches}
                onClear={handleClearRecent}
              />
              {/* Static pages shown as default */}
              <div className="px-2 py-1">
                <div className="px-2 pb-1 text-xs font-medium text-muted-foreground">
                  {tGroups('pages')}
                </div>
                {staticItems.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    data-index={index}
                    onClick={() => handleSelect(item.href)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors',
                      selectedIndex === index
                        ? 'bg-accent text-accent-foreground'
                        : 'text-foreground hover:bg-accent',
                    )}
                  >
                    <IconFileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span>{item.title}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Search results with query */}
          {hasQuery && (
            <>
              {/* Static page matches */}
              {filteredStaticItems.length > 0 && (
                <div className="px-2 py-1">
                  <div className="px-2 pb-1 text-xs font-medium text-muted-foreground">
                    {tGroups('pages')}
                  </div>
                  {filteredStaticItems.map((item, i) => (
                    <button
                      key={item.id}
                      type="button"
                      data-index={i}
                      onClick={() => handleSelect(item.href, query)}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors',
                        selectedIndex === i
                          ? 'bg-accent text-accent-foreground'
                          : 'text-foreground hover:bg-accent',
                      )}
                    >
                      <IconFileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span>{item.title}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Dynamic results grouped by collection */}
              {Object.entries(groupedResults).map(([category, items]) => {
                const labelKey = CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS]
                const groupLabel = labelKey ? tGroups(labelKey.split('.').pop()!) : category

                return (
                  <div key={category} className="px-2 py-1">
                    <div className="px-2 pb-1 text-xs font-medium text-muted-foreground">
                      {groupLabel}
                    </div>
                    {items.map((result) => {
                      const flatIndex = filteredStaticItems.length + results.indexOf(result)
                      const href = getSearchResultHref(
                        result,
                        selectedBrandSlug || result.brandSlug,
                      )

                      return (
                        <button
                          key={result.id}
                          type="button"
                          data-index={flatIndex}
                          onClick={() => handleSelect(href, query)}
                          className={cn(
                            'flex w-full items-center rounded-md px-2 py-2 text-sm transition-colors',
                            selectedIndex === flatIndex
                              ? 'bg-accent text-accent-foreground'
                              : 'text-foreground hover:bg-accent',
                          )}
                        >
                          <SearchResultItem result={result} query={query} />
                        </button>
                      )
                    })}
                  </div>
                )
              })}

              {/* Empty state */}
              {!isLoading && !hasResults && (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  {t('noResults')}
                </div>
              )}

              {/* Loading state */}
              {isLoading && results.length === 0 && (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  {t('searching')}
                </div>
              )}
            </>
          )}
        </div>

        <SearchFooter />
      </DialogContent>
    </Dialog>
  )
}

/** Renders the appropriate result component based on collection type */
function SearchResultItem({ result, query }: { result: SearchResult; query: string }) {
  switch (result.doc.relationTo) {
    case 'color-palettes':
      return <ColorResult result={result} query={query} />
    case 'templates':
      return <TemplateResult result={result} />
    case 'logo-sets':
      return <LogoResult result={result} />
    case 'typography-specs':
      return <TypographyResult result={result} />
    case 'guidelines':
      return <GuidelineResult result={result} />
    case 'downloadable-assets':
      return <AssetResult result={result} />
    default:
      return <GenericResult result={result} />
  }
}
