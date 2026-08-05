'use client'

import type { ReactNode } from 'react'
import { useBrand } from '@/components/brand/BrandProvider'

interface AssetsSectionsWrapperProps {
  brandSlug: string | undefined
  children: ReactNode
}

/**
 * Client wrapper that dims sections while a brand-switch navigation is pending,
 * then fades the new content in when the server re-render resolves.
 */
export function AssetsSectionsWrapper({ brandSlug, children }: AssetsSectionsWrapperProps) {
  const { isNavigating } = useBrand()

  return (
    <div
      className={
        isNavigating
          ? 'pointer-events-none opacity-50 transition-opacity duration-200'
          : 'transition-opacity duration-200'
      }
    >
      {/* key change triggers remount → animate-in fade fires on new content */}
      <div key={brandSlug ?? 'all'} className="animate-in fade-in-0 duration-300">
        {children}
      </div>
    </div>
  )
}
