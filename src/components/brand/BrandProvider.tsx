'use client'

import { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'

interface Brand {
  id: number
  name: string
  slug: string
  tagline?: string | null
  logo?: {
    primary?: {
      url?: string
    } | null
  }
}

interface BrandContextType {
  brands: Brand[]
  selectedBrand: Brand | null
  selectBrand: (slug: string | null) => void
  isLoading: boolean
  isSingleBrand: boolean
}

const BrandContext = createContext<BrandContextType | undefined>(undefined)

export function useBrand() {
  const context = useContext(BrandContext)
  if (context === undefined) {
    throw new Error('useBrand must be used within a BrandProvider')
  }
  return context
}

interface BrandProviderProps {
  children: ReactNode
  initialBrands?: Brand[]
}

export function BrandProvider({ children, initialBrands = [] }: BrandProviderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [brands, setBrands] = useState<Brand[]>(initialBrands)
  const [isLoading, setIsLoading] = useState(initialBrands.length === 0)
  const hasFetched = useRef(false)

  const brandParam = searchParams.get('brand')
  const isSingleBrand = brands.length === 1

  // Fetch brands if not provided - only once
  useEffect(() => {
    if (initialBrands.length > 0 || hasFetched.current) return
    hasFetched.current = true

    async function fetchBrands() {
      try {
        const response = await fetch('/api/brands?limit=100&depth=1')
        const data = await response.json()
        setBrands(data.docs || [])
      } catch (error) {
        console.error('Failed to fetch brands:', error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchBrands()
  }, [initialBrands.length])

  // Auto-select single brand - only when brands change
  useEffect(() => {
    if (brands.length === 1 && !brandParam && brands[0]?.slug) {
      const params = new URLSearchParams(searchParams.toString())
      params.set('brand', brands[0].slug)
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brands.length, brandParam, pathname])

  // Determine selected brand
  const selectedBrand = brandParam
    ? brands.find((b) => b.slug === brandParam) || null
    : isSingleBrand
      ? brands[0]
      : null

  const selectBrand = useCallback((slug: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (slug) {
      params.set('brand', slug)
    } else {
      params.delete('brand')
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }, [pathname, router, searchParams])

  return (
    <BrandContext.Provider
      value={{
        brands,
        selectedBrand,
        selectBrand,
        isLoading,
        isSingleBrand,
      }}
    >
      {children}
    </BrandContext.Provider>
  )
}
