import {
  deleteBrand,
  getAllCachedBrands,
  getBrandVersion,
  saveBrand,
  saveMedia,
} from './brand-store'
import type { OfflineBrandBundle } from '@/app/api/offline-bundle/route'

const ACCESS_LOST = 'access-lost' as const

/**
 * Fetch a brand bundle from the API
 */
async function fetchBrandBundle(
  slug: string,
): Promise<OfflineBrandBundle | typeof ACCESS_LOST | null> {
  try {
    const response = await fetch(`/api/offline-bundle?brand=${encodeURIComponent(slug)}`)
    if ([401, 403, 404].includes(response.status)) return ACCESS_LOST
    if (!response.ok) {
      console.error(`[Sync] Failed to fetch brand ${slug}: ${response.status}`)
      return null
    }
    return await response.json()
  } catch (error) {
    console.error(`[Sync] Network error fetching brand ${slug}:`, error)
    return null
  }
}

/**
 * Cache essential media files for a brand bundle
 */
async function cacheMediaForBundle(bundle: OfflineBrandBundle): Promise<void> {
  // Cross-origin URLs are blocked by the CSP and cannot be cached anyway (bundles cached before the server filter)
  const mediaUrls = bundle.mediaManifest.filter(
    (url) => url.startsWith('/') && !url.startsWith('//'),
  )

  // Limit concurrent downloads
  const batchSize = 5
  for (let i = 0; i < mediaUrls.length; i += batchSize) {
    const batch = mediaUrls.slice(i, i + batchSize)
    await Promise.allSettled(
      batch.map(async (url) => {
        try {
          const response = await fetch(url)
          if (response.ok) {
            const blob = await response.blob()
            await saveMedia(
              url,
              blob,
              response.headers.get('content-type') || 'application/octet-stream',
            )
          }
        } catch {
          // Silently fail for individual media files
          console.warn(`[Sync] Failed to cache media: ${url}`)
        }
      }),
    )
  }
}

/**
 * Sync a specific brand if it's stale (version mismatch)
 */
export async function syncBrandIfStale(slug: string): Promise<boolean> {
  if (!navigator.onLine) {
    console.log(`[Sync] Offline, skipping sync for ${slug}`)
    return false
  }

  try {
    const bundle = await fetchBrandBundle(slug)
    if (bundle === ACCESS_LOST) {
      await deleteBrand(slug)
      console.log(`[Sync] Removed brand ${slug} from offline cache (no longer accessible)`)
      return false
    }
    if (!bundle) return false

    const localVersion = await getBrandVersion(slug)

    if (localVersion === bundle.version) {
      console.log(`[Sync] Brand ${slug} is up to date (v${localVersion})`)
      return false
    }

    console.log(`[Sync] Updating brand ${slug}: ${localVersion || 'new'} → ${bundle.version}`)

    // Save the bundle
    await saveBrand(bundle)

    // Cache media files in background
    cacheMediaForBundle(bundle).catch((err) => {
      console.warn(`[Sync] Media caching failed for ${slug}:`, err)
    })

    return true
  } catch (error) {
    console.error(`[Sync] Error syncing brand ${slug}:`, error)
    return false
  }
}

/**
 * Sync all cached brands on app open
 */
export async function syncAllCachedBrands(): Promise<{
  synced: string[]
  failed: string[]
  skipped: string[]
}> {
  const result = {
    synced: [] as string[],
    failed: [] as string[],
    skipped: [] as string[],
  }

  if (!navigator.onLine) {
    console.log('[Sync] Offline, skipping all syncs')
    return result
  }

  const cachedBrands = await getAllCachedBrands()
  console.log(`[Sync] Checking ${cachedBrands.length} cached brands for updates...`)

  for (const brand of cachedBrands) {
    try {
      const didSync = await syncBrandIfStale(brand.slug)
      if (didSync) {
        result.synced.push(brand.slug)
      } else {
        result.skipped.push(brand.slug)
      }
    } catch {
      result.failed.push(brand.slug)
    }
  }

  if (result.synced.length > 0) {
    console.log(`[Sync] Updated brands: ${result.synced.join(', ')}`)
  }
  if (result.failed.length > 0) {
    console.warn(`[Sync] Failed brands: ${result.failed.join(', ')}`)
  }

  return result
}

/**
 * Cache a brand for offline use (triggered by user action or page visit)
 */
export async function cacheBrandForOffline(slug: string): Promise<boolean> {
  if (!navigator.onLine) {
    console.log(`[Sync] Cannot cache brand ${slug} while offline`)
    return false
  }

  try {
    const bundle = await fetchBrandBundle(slug)
    if (bundle === ACCESS_LOST) {
      await deleteBrand(slug)
      return false
    }
    if (!bundle) return false

    await saveBrand(bundle)

    // Cache media in background
    cacheMediaForBundle(bundle).catch((err) => {
      console.warn(`[Sync] Media caching failed for ${slug}:`, err)
    })

    console.log(`[Sync] Brand ${slug} cached for offline use`)
    return true
  } catch (error) {
    console.error(`[Sync] Error caching brand ${slug}:`, error)
    return false
  }
}

/**
 * Register service worker and set up message handlers
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) {
    console.log('[PWA] Service Worker not supported')
    return null
  }

  // Serwist is disabled in development, so /sw.js is missing or stale there
  if (process.env.NODE_ENV === 'development') {
    const registrations = await navigator.serviceWorker.getRegistrations()
    await Promise.all(registrations.map((r) => r.unregister()))
    console.info('[PWA] Service Worker disabled in development')
    return null
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    })

    console.log('[PWA] Service Worker registered:', registration.scope)

    // Listen for messages from the service worker
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data.type === 'BRAND_SYNCED') {
        console.log(
          `[PWA] Brand sync ${event.data.success ? 'completed' : 'failed'}: ${event.data.slug}`,
        )
      }
    })

    return registration
  } catch (error) {
    console.warn('[PWA] Service Worker registration failed:', error)
    return null
  }
}

/**
 * Request permission for push notifications (future use)
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) {
    return 'denied'
  }

  if (Notification.permission === 'granted') {
    return 'granted'
  }

  return await Notification.requestPermission()
}
