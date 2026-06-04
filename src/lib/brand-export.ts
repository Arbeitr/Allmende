import type {
  Brand,
  ColorPalette,
  DownloadableAsset,
  Guideline,
  IconographyGuideline,
  ImageryGuideline,
  LayoutSystem,
  LogoSet,
  Media,
  Moodboard,
  TypographySpec,
} from '@/payload-types'

export const EXPORT_SCHEMA = 'brand-platform-export'
export const EXPORT_VERSION = '1'

export const COLLECTIONS_TO_EXPORT = [
  'color-palettes',
  'typography-specs',
  'logo-sets',
  'iconography-guidelines',
  'imagery-guidelines',
  'layout-systems',
  'guidelines',
  'moodboards',
  'downloadable-assets',
] as const

export type ExportableCollectionSlug = (typeof COLLECTIONS_TO_EXPORT)[number]

export interface MediaEntry {
  id: string
  filename: string
  alt: string
  mimeType: string
  filesize: number | null | undefined
}

export interface BrandExportManifest {
  schema: typeof EXPORT_SCHEMA
  version: typeof EXPORT_VERSION
  exportedAt: string
  brand: Brand
  collections: {
    colorPalettes: ColorPalette[]
    typographySpecs: TypographySpec[]
    logoSets: LogoSet[]
    iconographyGuidelines: IconographyGuideline[]
    imageryGuidelines: ImageryGuideline[]
    layoutSystems: LayoutSystem[]
    guidelines: Guideline[]
    moodboards: Moodboard[]
    downloadableAssets: DownloadableAsset[]
  }
  media: MediaEntry[]
}

/**
 * Recursively traverses a data structure and collects all embedded Payload
 * media objects (identified by having `id`, `filename`, and `mimeType` fields)
 * into the provided map, deduplicating by ID.
 */
export function extractMediaDocs(
  data: unknown,
  map: Map<string, Media> = new Map(),
): Map<string, Media> {
  if (!data || typeof data !== 'object') return map

  if (Array.isArray(data)) {
    for (const item of data) extractMediaDocs(item, map)
    return map
  }

  const obj = data as Record<string, unknown>

  // Detect a populated Payload media object (id can be number in PostgreSQL)
  if (
    (typeof obj.id === 'string' || typeof obj.id === 'number') &&
    typeof obj.filename === 'string' &&
    typeof obj.mimeType === 'string'
  ) {
    const key = String(obj.id)
    if (!map.has(key)) {
      map.set(key, obj as unknown as Media)
    }
  }

  // Recurse into all object values
  for (const value of Object.values(obj)) {
    extractMediaDocs(value, map)
  }

  return map
}
