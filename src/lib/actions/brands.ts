'use server'

import { cookies } from 'next/headers'
import { BRAND_COOKIE_NAME } from '@/lib/brand-cookie'

/**
 * Server Action to clear a stale brand cookie.
 * Called by BrandProvider when it detects the cookie points to
 * an inaccessible brand.
 */
export async function clearStaleBrandCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(BRAND_COOKIE_NAME)
}
