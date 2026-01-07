import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { throttle as throttleFn, debounce as debounceFn } from 'throttle-debounce'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Re-export throttle from throttle-debounce
 */
export const throttle = throttleFn

/**
 * Re-export debounce from throttle-debounce
 */
export const debounce = debounceFn

/**
 * Get device memory in GB (defaults to 4GB if not available)
 * Safe for SSR - returns default value on server
 */
export function getDeviceMemory(): number {
  if (typeof navigator === 'undefined') return 4 // SSR default
  return (navigator as any).deviceMemory || 4
}

/**
 * Check if performance mode should be enabled (low memory devices)
 * Safe for SSR - returns false on server
 */
export function shouldEnablePerformanceMode(): boolean {
  if (typeof navigator === 'undefined') return false // SSR default
  const memory = getDeviceMemory()
  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent)
  return memory < 4 || isMobile
}
