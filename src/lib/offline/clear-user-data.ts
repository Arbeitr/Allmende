import { clearAllOfflineData } from './brand-store'
import { clearCachedSession } from './session-cache'

const CACHE_NAMES = [
  'offline-bundles',
  'brand-pages',
  'template-pages',
  'creation-pages',
  'media-cache',
  'static-assets',
]

const LAST_USER_KEY = 'brand-platform:last-user-id'

/**
 * Remove everything user-specific from the browser: service-worker caches,
 * offline brand data (IndexedDB) and the cached session. Each step is
 * independent so one failure doesn't leave the others behind.
 */
export async function clearUserData(): Promise<void> {
  const steps: Promise<unknown>[] = [clearAllOfflineData(), clearCachedSession()]
  if (typeof caches !== 'undefined') {
    steps.push(...CACHE_NAMES.map((name) => caches.delete(name)))
  }
  if (typeof navigator !== 'undefined') {
    // Also let the service worker clear, in case it re-populates a cache concurrently
    navigator.serviceWorker?.controller?.postMessage({ type: 'CLEAR_USER_CACHES' })
  }
  const results = await Promise.allSettled(steps)
  for (const r of results) {
    if (r.status === 'rejected') console.error('[Offline] Failed to clear user data:', r.reason)
  }
  try {
    localStorage.removeItem(LAST_USER_KEY)
  } catch {}
}

/** Clears local data when the signed-in user differs from the previous one in this browser. */
export async function clearDataOnUserChange(userId: string): Promise<void> {
  let previous: string | null = null
  try {
    previous = localStorage.getItem(LAST_USER_KEY)
  } catch {}
  if (previous && previous !== userId) await clearUserData()
  try {
    localStorage.setItem(LAST_USER_KEY, userId)
  } catch {}
}
