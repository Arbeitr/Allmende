/**
 * Brand cookie utilities for persistent brand selection
 * Uses session cookie (no expiry) - clears when browser closes
 */

export const BRAND_COOKIE_NAME = 'selectedBrand'

/**
 * Set the brand cookie (client-side)
 * Session cookie - no maxAge/expires means it clears when browser closes
 */
export function setBrandCookie(slug: string): void {
  if (typeof document === 'undefined') return
  const secureAttr = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${BRAND_COOKIE_NAME}=${encodeURIComponent(slug)}; path=/; SameSite=Lax${secureAttr}`
}

/**
 * Clear the brand cookie (client-side)
 */
export function clearBrandCookie(): void {
  if (typeof document === 'undefined') return
  const secureAttr = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${BRAND_COOKIE_NAME}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${secureAttr}`
}

/**
 * Get the brand cookie value (client-side)
 */
export function getBrandCookie(): string | null {
  if (typeof document === 'undefined') return null

  const cookies = document.cookie.split(';')
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split('=')
    if (name === BRAND_COOKIE_NAME && value) {
      return decodeURIComponent(value)
    }
  }
  return null
}
