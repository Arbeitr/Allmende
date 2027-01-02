'use client'

import { useCallback, useSyncExternalStore } from 'react'

/**
 * Hook to detect if viewport matches a media query
 * @param query - CSS media query string or minimum width number
 * @returns boolean indicating if the query matches
 */
export function useMediaQuery(query: string | number): boolean {
  const mediaQuery = typeof query === 'number' ? `(min-width: ${query}px)` : query

  const subscribe = useCallback(
    (onChange: () => void) => {
      const mediaQueryList = window.matchMedia(mediaQuery)
      mediaQueryList.addEventListener('change', onChange)
      return () => mediaQueryList.removeEventListener('change', onChange)
    },
    [mediaQuery],
  )

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(mediaQuery).matches,
    // Default to true on server; the actual value is applied after hydration
    () => true,
  )
}

/**
 * Hook to check if viewport is at least desktop width (1024px)
 */
export function useIsDesktop(): boolean {
  return useMediaQuery(1024)
}

/**
 * Hook to check if viewport is at least tablet width (768px)
 */
export function useIsTablet(): boolean {
  return useMediaQuery(768)
}

/**
 * Hook to check if viewport is mobile (less than 768px)
 */
export function useIsMobile(): boolean {
  const isTablet = useIsTablet()
  return !isTablet
}
