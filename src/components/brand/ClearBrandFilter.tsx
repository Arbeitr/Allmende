'use client'

import { IconX } from '@tabler/icons-react'
import { useBrand } from '@/components/brand/BrandProvider'

interface ClearBrandFilterProps {
  brandName: string
  filteringByLabel: string
}

/**
 * Client component for clearing brand filter.
 * Uses clearBrand() from context so that cookie state is updated immediately.
 */
export function ClearBrandFilter({ brandName, filteringByLabel }: ClearBrandFilterProps) {
  const { clearBrand } = useBrand()

  return (
    <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm">
      <span>
        {filteringByLabel} <strong>{brandName}</strong>
      </span>
      <button
        onClick={clearBrand}
        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-primary/20 text-primary transition-all hover:bg-primary/30 active:scale-95"
        aria-label="Filter entfernen"
      >
        <IconX className="h-3 w-3" />
      </button>
    </div>
  )
}
