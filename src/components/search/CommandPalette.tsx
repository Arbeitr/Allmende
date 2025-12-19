'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import Fuse from 'fuse.js'
import {
  IconTemplate,
  IconBook2,
  IconPalette,
  IconPhoto,
  IconTypography,
  IconFileText,
} from '@tabler/icons-react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'

interface SearchItem {
  id: string
  title: string
  description?: string
  type: 'template' | 'guideline' | 'color' | 'typography' | 'logo' | 'page'
  href: string
  keywords?: string[]
}

const iconMap = {
  template: IconTemplate,
  guideline: IconBook2,
  color: IconPalette,
  typography: IconTypography,
  logo: IconPhoto,
  page: IconFileText,
}

interface CommandPaletteProps {
  items?: SearchItem[]
}

export function CommandPalette({ items = [] }: CommandPaletteProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const router = useRouter()
  const t = useTranslations('search')
  const tc = useTranslations('common')

  // Static navigation items - use translations for titles
  const staticItems: SearchItem[] = [
    { id: 'nav-templates', title: tc('templates'), type: 'page', href: '/templates', keywords: ['templates', 'designs', 'marketing', 'vorlagen'] },
    { id: 'nav-brand', title: tc('brandPortal'), type: 'page', href: '/brand', keywords: ['brand', 'guidelines', 'portal', 'marke', 'richtlinien'] },
    { id: 'nav-assets', title: tc('assets'), type: 'page', href: '/assets', keywords: ['assets', 'downloads', 'files', 'dateien'] },
    { id: 'nav-colors', title: t('groups.colors'), type: 'page', href: '/brand/colors', keywords: ['colors', 'palette', 'hex', 'farben'] },
    { id: 'nav-typography', title: t('groups.typography'), type: 'page', href: '/brand/typography', keywords: ['fonts', 'typography', 'text', 'schriften', 'typografie'] },
    { id: 'nav-logos', title: t('groups.logos'), type: 'page', href: '/brand/logos', keywords: ['logo', 'brand', 'identity', 'marke'] },
  ]

  // Combine static and dynamic items
  const allItems = [...staticItems, ...items]

  // Initialize Fuse.js for fuzzy search
  const fuse = new Fuse(allItems, {
    keys: ['title', 'description', 'keywords'],
    threshold: 0.3,
    includeScore: true,
  })

  // Get search results
  const results = query.length > 0 
    ? fuse.search(query).map(result => result.item)
    : allItems

  // Group results by type
  const groupedResults = results.reduce((acc, item) => {
    const group = acc[item.type] || []
    group.push(item)
    acc[item.type] = group
    return acc
  }, {} as Record<string, SearchItem[]>)

  // Handle keyboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])

  const runCommand = useCallback((command: () => void) => {
    setOpen(false)
    command()
  }, [])

  const groupLabels: Record<string, string> = {
    page: t('groups.pages'),
    template: t('groups.templates'),
    guideline: t('groups.guidelines'),
    color: t('groups.colors'),
    typography: t('groups.typography'),
    logo: t('groups.logos'),
  }

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput 
        placeholder={tc('searchPlaceholder')} 
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>{t('noResults')}</CommandEmpty>
        
        {Object.entries(groupedResults).map(([type, items], index) => {
          const Icon = iconMap[type as keyof typeof iconMap] || IconFileText
          
          return (
            <div key={type}>
              {index > 0 && <CommandSeparator />}
              <CommandGroup heading={groupLabels[type] || type}>
                {items.map((item) => (
                  <CommandItem
                    key={item.id}
                    value={item.title}
                    onSelect={() => runCommand(() => router.push(item.href))}
                  >
                    <Icon className="mr-2 h-4 w-4" />
                    <div className="flex flex-col">
                      <span>{item.title}</span>
                      {item.description && (
                        <span className="text-xs text-muted-foreground">
                          {item.description}
                        </span>
                      )}
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </div>
          )
        })}
      </CommandList>
    </CommandDialog>
  )
}
