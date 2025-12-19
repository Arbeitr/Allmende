'use client'

import { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { setBrandCookie, clearBrandCookie, getBrandCookie } from '@/lib/brand-cookie'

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
  selectedBrandSlug: string | null
  selectBrand: (slug: string | null) => void
  clearBrand: () => void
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

  // Get brand from URL param first, then fall back to cookie
  // This handles the case where middleware rewrites don't update client-side searchParams
  const brandParamFromUrl = searchParams.get('brand')
  const [brandFromCookie, setBrandFromCookie] = useState<string | null>(null)
  
  // Read cookie on mount (client-side only)
  useEffect(() => {
    const cookieValue = getBrandCookie()
    setBrandFromCookie(cookieValue)
  }, [])

  // The effective brand slug - URL param takes precedence, then cookie
  const brandParam = brandParamFromUrl || brandFromCookie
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
      const slug = brands[0].slug
      setBrandCookie(slug)
      const params = new URLSearchParams(searchParams.toString())
      params.set('brand', slug)
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brands.length, brandParam, pathname])

  // Sync cookie with URL param when it changes (and update local state)
  useEffect(() => {
    if (brandParamFromUrl) {
      setBrandCookie(brandParamFromUrl)
      setBrandFromCookie(brandParamFromUrl)
    }
  }, [brandParamFromUrl])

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
      setBrandCookie(slug)
      setBrandFromCookie(slug)
    } else {
      params.delete('brand')
      clearBrandCookie()
      setBrandFromCookie(null)
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }, [pathname, router, searchParams])

  const clearBrand = useCallback(() => {
    clearBrandCookie()
    setBrandFromCookie(null)
    const params = new URLSearchParams(searchParams.toString())
    params.delete('brand')
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }, [pathname, router, searchParams])

  return (
    <BrandContext.Provider
      value={{
        brands,
        selectedBrand,
        selectedBrandSlug: brandParam,
        selectBrand,
        clearBrand,
        isLoading,
        isSingleBrand,
      }}
    >
      {children}
    </BrandContext.Provider>
  )
}
