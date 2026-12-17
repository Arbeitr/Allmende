'use client'

import { createContext, useContext, useMemo } from 'react'
import type { BrandColorMap } from '@/lib/lexical/brandColor/shared'

type BrandColorsContextValue = {
  colors: BrandColorMap
  brandSlug: string | null
}

const BrandColorsContext = createContext<BrandColorsContextValue>({ colors: {}, brandSlug: null })

export function BrandColorsProvider({
  colors,
  brandSlug,
  children,
}: {
  colors: BrandColorMap
  brandSlug: string | null
  children: React.ReactNode
}) {
  const value = useMemo(() => ({ colors, brandSlug }), [colors, brandSlug])
  return <BrandColorsContext.Provider value={value}>{children}</BrandColorsContext.Provider>
}

export function useBrandColors() {
  return useContext(BrandColorsContext)
}
