import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { BRAND_COOKIE_NAME } from '@/lib/brand-cookie'

/**
 * Middleware to persist brand selection across navigation
 * Uses URL rewriting (not redirect) for seamless UX without flashing
 *
 * Note: Rate limiting for auth routes is implemented directly in API routes
 * using rate-limiter-flexible (Node.js runtime) rather than edge middleware,
 * as edge runtime has limitations with certain Node.js modules.
 */
export function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl

  // ── OIDC SSO 2FA setup guard ──────────────────────────────────────────────
  // If the user is in the middle of 2FA setup (Branch B of OIDC flow), restrict
  // them to the setup page and auth API routes only.
  const isSetupPending = request.cookies.has('__Host-yunohost_2fa_setup')
  if (isSetupPending) {
    const allowed =
      pathname.startsWith('/settings/two-factor') ||
      pathname.startsWith('/api/auth') ||
      pathname.startsWith('/api/better-auth')
    if (!allowed) {
      return NextResponse.redirect(new URL('/settings/two-factor?setup_required=1', request.url))
    }
  }
  // ─────────────────────────────────────────────────────────────────────────

  // Skip if already has brand param or explicitly clearing brand
  if (searchParams.has('brand') || searchParams.has('clearBrand')) {
    // If clearBrand param exists, remove the cookie and redirect without it
    if (searchParams.has('clearBrand')) {
      const url = request.nextUrl.clone()
      url.searchParams.delete('clearBrand')
      url.searchParams.delete('brand')
      const response = NextResponse.redirect(url)
      response.cookies.delete(BRAND_COOKIE_NAME)
      return response
    }
    return NextResponse.next()
  }

  // Skip brand injection on the brand selection page — always show full listing
  if (pathname === '/brand') {
    return NextResponse.next()
  }

  // Read brand from cookie
  const brandSlug = request.cookies.get(BRAND_COOKIE_NAME)?.value

  // No brand cookie - continue normally
  if (!brandSlug) {
    return NextResponse.next()
  }

  // Rewrite URL to include brand param (seamless, no redirect flash)
  const url = request.nextUrl.clone()
  url.searchParams.set('brand', brandSlug)

  return NextResponse.rewrite(url)
}

/**
 * Configure which routes the middleware applies to
 * Only frontend routes - exclude API, admin, static files, and service worker
 */
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - admin (Payload admin)
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - public files (images, etc.)
     * - sw.js (service worker)
     * - workbox-* (workbox files)
     * - swe-worker-* (serwist worker files)
     */
    '/((?!api|admin|_next/static|_next/image|favicon.ico|sw\\.js|workbox-.*|swe-worker-.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
