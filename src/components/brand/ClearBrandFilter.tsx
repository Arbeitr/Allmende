'use client'

import { IconX } from '@tabler/icons-react'
import { BrandLink } from '@/components/brand/BrandLink'

interface ClearBrandFilterProps {
  brandName: string
  clearUrl: string
  filteringByLabel: string
}

/**
 * Client component for clearing brand filter with proper cookie handling
 */
export function ClearBrandFilter({ brandName, clearUrl, filteringByLabel }: ClearBrandFilterProps) {
  return (
    <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm">
      <span>
        {filteringByLabel} <strong>{brandName}</strong>
      </span>
      <BrandLink
        href={clearUrl}
        preserveBrand={false}
        className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/20 text-primary hover:bg-primary/30"
      >
        <IconX className="h-3 w-3" />
      </BrandLink>
    </div>
  )
}
