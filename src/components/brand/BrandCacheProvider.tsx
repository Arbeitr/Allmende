'use client'

import { useEffect, useRef } from 'react'
import { cacheBrandForOffline, getBrand } from '@/lib/offline'
import { useOnlineStatus } from '@/components/layout/OfflineIndicator'

interface BrandCacheProviderProps {
  slug: string
  children: React.ReactNode
}

/**
 * Client component that automatically caches a brand for offline use
 * when the page is visited while online.
 * 
 * This wraps brand pages and:
 * 1. Caches brand data to IndexedDB on first visit (while online)
 * 2. Logs caching status for debugging
 * 3. Renders children immediately - caching happens in background
 */
export function BrandCacheProvider({ slug, children }: BrandCacheProviderProps) {
  const isOnline = useOnlineStatus()
  const hasCached = useRef(false)

  useEffect(() => {
    // Only attempt once per mount
    if (hasCached.current) return

    async function cacheData() {
      if (!isOnline) {
        // When offline, check if we have cached data
        try {
          const cached = await getBrand(slug)
          if (cached) {
            console.log(`[PWA] Brand "${slug}" available from offline cache`)
          } else {
            console.log(`[PWA] Brand "${slug}" not in offline cache`)
          }
        } catch (e) {
          console.warn(`[PWA] Could not check offline cache for "${slug}"`)
        }
        return
      }

      hasCached.current = true
      console.log(`[PWA] Caching brand "${slug}" for offline use...`)

      try {
        const success = await cacheBrandForOffline(slug)
        if (success) {
          console.log(`[PWA] ✓ Brand "${slug}" cached successfully for offline use`)
        } else {
          console.warn(`[PWA] ✗ Failed to cache brand "${slug}"`)
        }
      } catch (error) {
        console.error(`[PWA] Error caching brand "${slug}":`, error)
      }
    }

    cacheData()
  }, [slug, isOnline])

  return <>{children}</>
}
