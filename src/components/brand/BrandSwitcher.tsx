'use client'

import { useTranslations } from 'next-intl'
import { IconChevronDown, IconBuilding } from '@tabler/icons-react'
import { useBrand } from '@/components/brand/BrandProvider'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function BrandSwitcher() {
  const { brands, selectedBrand, selectedBrandSlug, selectBrand, isLoading, isSingleBrand } = useBrand()
  const t = useTranslations('brand')

  // Hide switcher if only one brand exists
  if (isSingleBrand || brands.length === 0) {
    return null
  }

  // Show loading state with slug name if available
  if (isLoading) {
    return (
      <Button variant="outline" className="h-9 gap-2 px-3" disabled>
        <IconBuilding className="h-4 w-4 text-muted-foreground" />
        <span className="max-w-[120px] truncate text-sm">
          {selectedBrandSlug || t('selectBrand')}
        </span>
        <IconChevronDown className="h-4 w-4 text-muted-foreground" />
      </Button>
    )
  }

  // Determine display name - use selected brand or fall back to slug
  const displayName = selectedBrand?.name || selectedBrandSlug || t('selectBrand')

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="h-9 gap-2 px-3"
          aria-label={t('switchBrand')}
        >
          {selectedBrand?.logo?.primary?.url ? (
            <img
              src={selectedBrand.logo.primary.url}
              alt=""
              className="h-5 w-5 rounded object-contain"
            />
          ) : (
            <IconBuilding className="h-4 w-4 text-muted-foreground" />
          )}
          <span className="max-w-[120px] truncate text-sm">
            {displayName}
          </span>
          <IconChevronDown className="h-4 w-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        {brands.map((brand) => (
          <DropdownMenuItem
            key={brand.id}
            onClick={() => selectBrand(brand.slug)}
            className={cn(
              'flex items-center gap-3 cursor-pointer',
              selectedBrand?.id === brand.id && 'bg-accent'
            )}
          >
            {brand.logo?.primary?.url ? (
              <img
                src={brand.logo.primary.url}
                alt=""
                className="h-6 w-6 rounded object-contain"
              />
            ) : (
              <div className="flex h-6 w-6 items-center justify-center rounded bg-muted">
                <IconBuilding className="h-4 w-4 text-muted-foreground" />
              </div>
            )}
            <div className="flex flex-col">
              <span className="font-medium">{brand.name}</span>
              {brand.tagline && (
                <span className="text-xs text-muted-foreground line-clamp-1">
                  {brand.tagline}
                </span>
              )}
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
