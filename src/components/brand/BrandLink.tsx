'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { ComponentProps, MouseEvent } from 'react'
import { clearBrandCookie } from '@/lib/brand-cookie'

type BrandLinkProps = ComponentProps<typeof Link> & {
  /**
   * Whether to preserve the brand query parameter when navigating.
   * Set to false for "Clear filter" links that should remove brand context.
   * @default true
   */
  preserveBrand?: boolean
}

/**
 * A Link component that automatically preserves the brand query parameter.
 * Use this instead of next/link for navigation that should maintain brand context.
 * 
 * When preserveBrand={false}, the cookie is also cleared to prevent middleware
 * from re-injecting the brand param on the next navigation.
 */
export function BrandLink({ href, preserveBrand = true, onClick, ...props }: BrandLinkProps) {
  const searchParams = useSearchParams()
  const brandParam = searchParams.get('brand')

  // Build the href with brand param preserved (or explicitly removed)
  let finalHref = href

  if (preserveBrand && brandParam && typeof href === 'string') {
    const url = new URL(href, 'http://placeholder')
    if (!url.searchParams.has('brand')) {
      url.searchParams.set('brand', brandParam)
    }
    finalHref = `${url.pathname}${url.search}`
  } else if (preserveBrand && brandParam && typeof href === 'object') {
    const query = (href.query as Record<string, string | string[] | undefined>) || {}
    finalHref = {
      ...href,
      query: {
        ...query,
        brand: brandParam,
      },
    }
  } else if (!preserveBrand && typeof href === 'string') {
    // When not preserving brand, add clearBrand param to trigger middleware cookie clearing
    const url = new URL(href, 'http://placeholder')
    url.searchParams.delete('brand')
    url.searchParams.set('clearBrand', '1')
    finalHref = `${url.pathname}${url.search}`
  }

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    // Clear cookie immediately when not preserving brand
    if (!preserveBrand) {
      clearBrandCookie()
    }
    // Call original onClick if provided
    onClick?.(e)
  }

  return <Link href={finalHref} onClick={handleClick} {...props} />
}
