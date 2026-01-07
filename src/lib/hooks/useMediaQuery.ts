'use client'

import { useState, useEffect } from 'react'

/**
 * Hook to detect if viewport matches a media query
 * @param query - CSS media query string or minimum width number
 * @returns boolean indicating if the query matches
 */
export function useMediaQuery(query: string | number): boolean {
  const mediaQuery = typeof query === 'number' ? `(min-width: ${query}px)` : query
  
  const [matches, setMatches] = useState<boolean>(() => {
    // Default to true on server to avoid hydration mismatch
    // The actual value will be set on client mount
    if (typeof window === 'undefined') {
      return true
    }
    return window.matchMedia(mediaQuery).matches
  })

  useEffect(() => {
    const mediaQueryList = window.matchMedia(mediaQuery)
    
    // Set initial value
    setMatches(mediaQueryList.matches)

    // Create event listener
    const listener = (event: MediaQueryListEvent) => {
      setMatches(event.matches)
    }

    // Add listener
    mediaQueryList.addEventListener('change', listener)

    // Cleanup
    return () => {
      mediaQueryList.removeEventListener('change', listener)
    }
  }, [mediaQuery])

  return matches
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
