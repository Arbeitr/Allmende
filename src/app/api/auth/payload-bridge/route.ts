import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import config from '@payload-config'
import { checkAuthRateLimitByIP, getClientIP } from '@/lib/rate-limiter'
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'
import { isSubAdminOrAbove } from '@/lib/access/roles'

/**
 * Payload Admin Bridge Endpoint
 *
 * This endpoint creates a Payload session for users authenticated via better-auth.
 * It enables SSO access to the Payload admin panel.
 *
 * Flow:
 * 1. User authenticates via better-auth (frontend login)
 * 2. User navigates to /admin (Payload admin panel)
 * 3. Payload middleware redirects unauthenticated users
 * 4. This bridge endpoint:
 *    - Verifies better-auth session
 *    - Creates/updates user in Payload Users collection
 *    - Sets Payload session cookie
 *    - Redirects to admin panel
 *
 * Security:
 * - Only admins can access Payload admin panel
 * - Session is validated server-side
 * - Payload user synced from better-auth
 */

export async function GET(request: NextRequest) {
  // Feature flag guard
  const rawSettings = await getPlatformSettings()
  const { wordpressSsoEnabled } = resolveSettings(rawSettings)
  if (!wordpressSsoEnabled) {
    return NextResponse.json({ error: 'Feature disabled' }, { status: 403 })
  }

  try {
    // Rate limit to prevent abuse
    const clientIP = getClientIP(request)
    const rateLimitResult = await checkAuthRateLimitByIP(clientIP)
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { error: 'Too many requests' },
        {
          status: 429,
          headers: { 'Retry-After': String(Math.ceil(rateLimitResult.msBeforeNext / 1000)) },
        },
      )
    }

    // Get better-auth session
    const session = await auth.api.getSession({
      headers: await headers(),
    })

    if (!session?.user) {
      // Not logged in - redirect to frontend login
      return NextResponse.redirect(new URL('/login?redirect=/admin', request.url))
    }

    // Check if user has admin or sub-admin role
    if (!isSubAdminOrAbove(session.user)) {
      return NextResponse.redirect(new URL('/?error=unauthorized', request.url))
    }

    // Get Payload instance
    const payload = await getPayload({ config })

    // Find or create user in Payload Users collection
    const payloadUser = await payload.find({
      collection: 'users',
      where: {
        email: { equals: session.user.email },
      },
      limit: 1,
    })

    if (payloadUser.docs.length === 0) {
      // Create user in Payload
      await payload.create({
        collection: 'users',
        data: {
          email: session.user.email,
          name: session.user.name || session.user.email,
          // Set a random password since auth is via better-auth
          password: crypto.randomUUID(),
          role: mapRole(session.user.role as string) as 'admin' | 'creator' | 'viewer',
        },
      })
    } else {
      // Update existing user's role
      const existingUser = payloadUser.docs[0]
      await payload.update({
        collection: 'users',
        id: existingUser.id,
        data: {
          role: mapRole(session.user.role as string) as 'admin' | 'creator' | 'viewer',
          name: session.user.name || existingUser.name,
        },
      })
    }

    // Redirect to Payload admin
    // Session management: Payload authenticates via the 'better-auth' strategy
    // defined in Users collection. The custom strategy validates the better-auth
    // session server-side, so no explicit Payload session cookie is needed here.
    return NextResponse.redirect(new URL('/admin', request.url))
  } catch (error) {
    console.error('Payload bridge error:', error)
    return NextResponse.json({ error: 'Failed to bridge authentication' }, { status: 500 })
  }
}

/**
 * Map better-auth roles to Payload roles
 * Roles are now aligned: admin, creator, viewer
 */
function mapRole(betterAuthRole: string): string {
  // Roles are aligned between better-auth and Payload
  // No mapping needed, just validate
  const validRoles = ['admin', 'creator', 'viewer']
  return validRoles.includes(betterAuthRole) ? betterAuthRole : 'viewer'
}
