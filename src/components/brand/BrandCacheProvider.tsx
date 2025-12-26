'use client'

import { useEffect, useRef } from 'react'
import { cacheBrandForOffline } from '@/lib/offline'
import { useOnlineStatus } from '@/components/layout/OfflineIndicator'

interface BrandCacheProviderProps {
  slug: string
  children: React.ReactNode
}

/**
 * Client component that caches a brand for offline use when the page is visited
 * Wrap brand detail pages with this component to enable automatic caching
 */
export function BrandCacheProvider({ slug, children }: BrandCacheProviderProps) {
  const isOnline = useOnlineStatus()
  const hasCached = useRef(false)

  useEffect(() => {
    // Only cache once per mount, and only when online
    if (hasCached.current || !isOnline) return
    hasCached.current = true

    // Cache the brand in the background
    cacheBrandForOffline(slug).catch((error) => {
      console.warn(`[PWA] Failed to cache brand ${slug}:`, error)
    })
  }, [slug, isOnline])

  return <>{children}</>
}
