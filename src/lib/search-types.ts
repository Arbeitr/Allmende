/**
 * Shared types and helpers for the global search system.
 * The search plugin creates a `search` collection with custom fields:
 * - title: string
 * - description: textarea (searchable text)
 * - metadata: json (structured data for rich rendering)
 * - slug: text (URL slug for guidelines)
 * - brandSlug: text (for brand-scoped filtering)
 * - doc: { relationTo: string, value: string } (polymorphic reference)
 * - priority: number (sort order)
 */

import { guidelineHref } from '@/lib/utils/guideline-href'

// -- Collection category types used by doc.relationTo --

export const SEARCH_CATEGORIES = [
  'color-palettes',
  'templates',
  'logo-sets',
  'typography-specs',
  'guidelines',
  'downloadable-assets',
  'iconography-guidelines',
  'imagery-guidelines',
  'layout-systems',
] as const

export type SearchCategory = (typeof SEARCH_CATEGORIES)[number]

// Static pages that are always shown (not from the plugin)
export const STATIC_CATEGORY = 'page' as const

export type SearchResultCategory = SearchCategory | typeof STATIC_CATEGORY

// -- Metadata types per collection --

export interface ColorMetadata {
  type?: string
  colors: Array<{
    name?: string
    hex?: string
    rgb?: string
    cmyk?: string
    pantone?: string
    shade?: string
    contrastColor?: string
  }>
}

export interface TemplateMetadata {
  category?: string
  subcategory?: string
  status?: string
  thumbnailUrl?: string
}

export interface LogoMetadata {
  variant?: string
  format?: string
  thumbnailUrl?: string
}

export interface TypographyMetadata {
  fontFamily?: string
  category?: string
  weights?: string[]
  googleFontUrl?: string
}

export interface GuidelineMetadata {
  slug?: string
  category?: string
  visibility?: string
}

export interface AssetMetadata {
  type?: string
  previewUrl?: string
}

export interface IconographyMetadata {
  style?: string
}

// Empty metadata for imagery-guidelines, layout-systems
export type EmptyMetadata = Record<string, never>

// -- Search result shape from the API --

export interface SearchResult {
  id: string
  title: string
  description?: string
  metadata?: Record<string, unknown> | string | null // JSON field — can be object or string
  slug?: string
  brandSlug?: string
  priority?: number
  doc: {
    relationTo: string
    value: string | number | { id: string }
  }
  updatedAt: string
  createdAt: string
}

export interface SearchResponse {
  docs: SearchResult[]
  totalDocs: number
  limit: number
  totalPages: number
  page: number
  pagingCounter: number
  hasPrevPage: boolean
  hasNextPage: boolean
  prevPage: number | null
  nextPage: number | null
}

// -- Helpers --

export function parseMetadata<T = Record<string, unknown>>(
  metadata?: Record<string, unknown> | string | null,
): T | null {
  if (!metadata) return null
  if (typeof metadata === 'object') return metadata as T
  try {
    return JSON.parse(metadata) as T
  } catch {
    return null
  }
}

export function getDocId(doc: SearchResult['doc']): string {
  if (typeof doc.value === 'string' || typeof doc.value === 'number') return String(doc.value)
  return doc.value.id
}

/**
 * Build the frontend URL for a search result.
 * brandSlug is required for brand-portal routes.
 */
export function getSearchResultHref(result: SearchResult, brandSlug?: string | null): string {
  const docId = getDocId(result.doc)
  const collection = result.doc.relationTo as SearchResultCategory

  switch (collection) {
    case 'color-palettes':
      return brandSlug ? `/brand/${brandSlug}/colors` : '/brand'
    case 'templates':
      return `/templates/${docId}/preview`
    case 'logo-sets':
      return brandSlug ? `/brand/${brandSlug}/logos` : '/brand'
    case 'typography-specs':
      return brandSlug ? `/brand/${brandSlug}/typography` : '/brand'
    case 'guidelines': {
      const meta = parseMetadata<GuidelineMetadata>(result.metadata)
      const guideSlug = meta?.slug || result.slug
      return guideSlug ? guidelineHref(guideSlug, result.brandSlug || brandSlug) : '/brand'
    }
    case 'downloadable-assets':
      return '/assets'
    case 'iconography-guidelines':
      return brandSlug ? `/brand/${brandSlug}/iconography` : '/brand'
    case 'imagery-guidelines':
      return brandSlug ? `/brand/${brandSlug}/imagery` : '/brand'
    case 'layout-systems':
      return brandSlug ? `/brand/${brandSlug}/layouts` : '/brand'
    case 'page':
      return '' // static pages handle their own href
    default:
      return '/'
  }
}

/**
 * Find colors in a palette that match the search query (by name or hex substring).
 */
export function getMatchingColors(
  metadata: ColorMetadata | null,
  query: string,
): ColorMetadata['colors'] {
  if (!metadata?.colors || !query) return metadata?.colors || []

  const q = query.toLowerCase()
  const matching = metadata.colors.filter((c) => {
    const nameMatch = c.name?.toLowerCase().includes(q)
    const hexMatch = c.hex?.toLowerCase().includes(q)
    const pantoneMatch = c.pantone?.toLowerCase().includes(q)
    return nameMatch || hexMatch || pantoneMatch
  })

  // If no specific match, return all colors (the palette itself matched on title/type)
  return matching.length > 0 ? matching : metadata.colors
}

// -- Tab definitions --

export interface SearchTab {
  key: SearchResultCategory | 'all'
  labelKey: string // i18n key
  collection?: SearchCategory // for API filtering
}

export const SEARCH_TABS: SearchTab[] = [
  { key: 'all', labelKey: 'search.tabs.all' },
  { key: 'color-palettes', labelKey: 'search.tabs.colors', collection: 'color-palettes' },
  { key: 'templates', labelKey: 'search.tabs.templates', collection: 'templates' },
  { key: 'logo-sets', labelKey: 'search.tabs.logos', collection: 'logo-sets' },
  { key: 'typography-specs', labelKey: 'search.tabs.typography', collection: 'typography-specs' },
  { key: 'guidelines', labelKey: 'search.tabs.guidelines', collection: 'guidelines' },
  { key: 'downloadable-assets', labelKey: 'search.tabs.assets', collection: 'downloadable-assets' },
  {
    key: 'iconography-guidelines',
    labelKey: 'search.tabs.iconography',
    collection: 'iconography-guidelines',
  },
  { key: 'imagery-guidelines', labelKey: 'search.tabs.imagery', collection: 'imagery-guidelines' },
  { key: 'layout-systems', labelKey: 'search.tabs.layouts', collection: 'layout-systems' },
]

// -- Category display info --

export const CATEGORY_LABELS: Record<SearchCategory, string> = {
  'color-palettes': 'search.groups.colors',
  templates: 'search.groups.templates',
  'logo-sets': 'search.groups.logos',
  'typography-specs': 'search.groups.typography',
  guidelines: 'search.groups.guidelines',
  'downloadable-assets': 'search.groups.assets',
  'iconography-guidelines': 'search.groups.iconography',
  'imagery-guidelines': 'search.groups.imagery',
  'layout-systems': 'search.groups.layouts',
}
