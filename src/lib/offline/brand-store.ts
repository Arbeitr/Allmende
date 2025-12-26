import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { OfflineBrandBundle } from '@/app/api/offline-bundle/route'

const DB_NAME = 'brand-platform-offline'
const DB_VERSION = 1
const MAX_CACHED_BRANDS = 3

interface BrandPlatformDB extends DBSchema {
  brands: {
    key: string // brand slug
    value: {
      slug: string
      bundle: OfflineBrandBundle
      cachedAt: number
      lastAccessedAt: number
    }
    indexes: { 'by-last-accessed': number }
  }
  media: {
    key: string // media URL
    value: {
      url: string
      blob: Blob
      mimeType: string
      cachedAt: number
    }
  }
  metadata: {
    key: string
    value: {
      key: string
      value: unknown
    }
  }
}

let dbInstance: IDBPDatabase<BrandPlatformDB> | null = null

/**
 * Get or create the IndexedDB database instance
 */
export async function getDB(): Promise<IDBPDatabase<BrandPlatformDB>> {
  if (dbInstance) return dbInstance

  dbInstance = await openDB<BrandPlatformDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Brands store
      if (!db.objectStoreNames.contains('brands')) {
        const brandStore = db.createObjectStore('brands', { keyPath: 'slug' })
        brandStore.createIndex('by-last-accessed', 'lastAccessedAt')
      }

      // Media store
      if (!db.objectStoreNames.contains('media')) {
        db.createObjectStore('media', { keyPath: 'url' })
      }

      // Metadata store
      if (!db.objectStoreNames.contains('metadata')) {
        db.createObjectStore('metadata', { keyPath: 'key' })
      }
    },
  })

  return dbInstance
}

/**
 * Save a brand bundle to IndexedDB with LRU eviction
 */
export async function saveBrand(bundle: OfflineBrandBundle): Promise<void> {
  const db = await getDB()
  const slug = bundle.brand.slug ?? ''

  // Save the brand bundle
  await db.put('brands', {
    slug,
    bundle,
    cachedAt: Date.now(),
    lastAccessedAt: Date.now(),
  })

  // Perform LRU eviction if we have too many brands
  await evictLRUBrands()
}

/**
 * Get a cached brand bundle by slug
 */
export async function getBrand(slug: string): Promise<OfflineBrandBundle | null> {
  const db = await getDB()
  const record = await db.get('brands', slug)

  if (!record) return null

  // Update last accessed time
  await db.put('brands', {
    ...record,
    lastAccessedAt: Date.now(),
  })

  return record.bundle
}

/**
 * Get all cached brands (for offline display)
 */
export async function getAllCachedBrands(): Promise<
  Array<{
    slug: string
    name: string
    cachedAt: number
    version: string
  }>
> {
  const db = await getDB()
  const records = await db.getAll('brands')

  return records.map((record) => ({
    slug: record.slug,
    name: record.bundle.brand.name,
    cachedAt: record.cachedAt,
    version: record.bundle.version,
  }))
}

/**
 * Get the version hash of a cached brand
 */
export async function getBrandVersion(slug: string): Promise<string | null> {
  const db = await getDB()
  const record = await db.get('brands', slug)
  return record?.bundle.version ?? null
}

/**
 * Delete a cached brand
 */
export async function deleteBrand(slug: string): Promise<void> {
  const db = await getDB()
  await db.delete('brands', slug)
}

/**
 * Evict least recently used brands to stay under MAX_CACHED_BRANDS
 */
async function evictLRUBrands(): Promise<void> {
  const db = await getDB()
  const allBrands = await db.getAllFromIndex('brands', 'by-last-accessed')

  if (allBrands.length <= MAX_CACHED_BRANDS) return

  // Sort by last accessed (oldest first) and delete excess
  const brandsToDelete = allBrands
    .sort((a, b) => a.lastAccessedAt - b.lastAccessedAt)
    .slice(0, allBrands.length - MAX_CACHED_BRANDS)

  for (const brand of brandsToDelete) {
    await db.delete('brands', brand.slug)
    console.log(`[PWA] Evicted brand from cache: ${brand.slug}`)
  }
}

/**
 * Check if a brand needs to be synced (version mismatch)
 */
export async function checkBrandNeedsSync(
  slug: string,
  serverVersion: string
): Promise<boolean> {
  const localVersion = await getBrandVersion(slug)
  return localVersion !== serverVersion
}

/**
 * Cache a media file blob
 */
export async function saveMedia(url: string, blob: Blob, mimeType: string): Promise<void> {
  const db = await getDB()
  await db.put('media', {
    url,
    blob,
    mimeType,
    cachedAt: Date.now(),
  })
}

/**
 * Get a cached media file
 */
export async function getMedia(url: string): Promise<Blob | null> {
  const db = await getDB()
  const record = await db.get('media', url)
  return record?.blob ?? null
}

/**
 * Clear all offline data
 */
export async function clearAllOfflineData(): Promise<void> {
  const db = await getDB()
  await db.clear('brands')
  await db.clear('media')
  await db.clear('metadata')
}

/**
 * Get storage usage estimate
 */
export async function getStorageEstimate(): Promise<{
  usage: number
  quota: number
  percentage: number
} | null> {
  if (!navigator.storage?.estimate) return null

  const estimate = await navigator.storage.estimate()
  const usage = estimate.usage ?? 0
  const quota = estimate.quota ?? 0

  return {
    usage,
    quota,
    percentage: quota > 0 ? (usage / quota) * 100 : 0,
  }
}
