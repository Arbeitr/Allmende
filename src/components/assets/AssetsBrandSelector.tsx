'use client'

import { useTranslations } from 'next-intl'
import { IconBuilding } from '@tabler/icons-react'
import { useBrand } from '@/components/brand/BrandProvider'

export function AssetsBrandSelector() {
  const { brands, selectedBrandSlug, selectBrand, isLoading } = useBrand()
  const t = useTranslations('assets')

  // Hide when a brand is already explicitly selected (via URL/cookie) or no brands available
  if (isLoading || brands.length === 0 || selectedBrandSlug) {
    return null
  }

  return (
    <div className="mt-4">
      <p className="mb-2 text-sm text-muted-foreground">{t('filterByBrand')}</p>
      <div className="flex flex-wrap gap-2">
        {brands.map((brand) => (
          <button
            key={brand.id}
            onClick={() => selectBrand(brand.slug)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm transition-all hover:bg-primary/20 active:scale-95"
          >
            {brand.logo?.primary?.url ? (
              <img
                src={brand.logo.primary.url}
                alt=""
                className="h-4 w-4 rounded-full object-contain"
              />
            ) : (
              <IconBuilding className="h-4 w-4 text-primary/70" />
            )}
            <span className="font-medium">{brand.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
