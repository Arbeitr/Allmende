'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { IconWifiOff, IconRefresh, IconBrandPatreon } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { getAllCachedBrands } from '@/lib/offline'

interface CachedBrand {
  slug: string
  name: string
  cachedAt: number
  version: string
}

/**
 * Offline fallback page
 * Shown when the user navigates to a page that isn't cached while offline
 */
export default function OfflinePage() {
  const [cachedBrands, setCachedBrands] = useState<CachedBrand[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function loadCachedBrands() {
      try {
        const brands = await getAllCachedBrands()
        setCachedBrands(brands)
      } catch (error) {
        console.error('Failed to load cached brands:', error)
      } finally {
        setIsLoading(false)
      }
    }

    loadCachedBrands()
  }, [])

  const handleRetry = () => {
    window.location.reload()
  }

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] flex-col items-center justify-center px-4 py-16">
      <div className="mx-auto max-w-md text-center">
        {/* Offline Icon */}
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30">
          <IconWifiOff className="h-10 w-10 text-amber-600 dark:text-amber-400" />
        </div>

        {/* Title */}
        <h1 className="mb-2 text-2xl font-bold tracking-tight">
          You&apos;re Offline
        </h1>

        {/* Description */}
        <p className="mb-8 text-muted-foreground">
          It looks like you&apos;ve lost your internet connection. Some features
          may be limited, but you can still access cached content.
        </p>

        {/* Retry Button */}
        <Button onClick={handleRetry} className="mb-8">
          <IconRefresh className="mr-2 h-4 w-4" />
          Try Again
        </Button>

        {/* Cached Brands Section */}
        {!isLoading && cachedBrands.length > 0 && (
          <div className="mt-8 border-t pt-8">
            <h2 className="mb-4 text-lg font-semibold">
              Available Offline
            </h2>
            <div className="space-y-2">
              {cachedBrands.map((brand) => (
                <Link
                  key={brand.slug}
                  href={`/brand/${brand.slug}`}
                  className="flex items-center justify-between rounded-lg border bg-card p-3 transition-colors hover:bg-accent"
                >
                  <div className="flex items-center gap-3">
                    <IconBrandPatreon className="h-5 w-5 text-primary" />
                    <span className="font-medium">{brand.name}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Cached{' '}
                    {new Date(brand.cachedAt).toLocaleDateString()}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* No cached content message */}
        {!isLoading && cachedBrands.length === 0 && (
          <div className="mt-8 rounded-lg border border-dashed p-6">
            <p className="text-sm text-muted-foreground">
              No content has been cached for offline use yet. Visit brand pages
              while online to make them available offline.
            </p>
          </div>
        )}

        {/* Loading state */}
        {isLoading && (
          <div className="mt-8">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        )}

        {/* Home Link */}
        <div className="mt-8">
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            ← Back to Home
          </Link>
        </div>
      </div>
    </div>
  )
}
