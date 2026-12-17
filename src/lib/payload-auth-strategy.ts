import type { Payload, PayloadRequest } from 'payload'
import { auth } from './auth'

import { createLogger } from '@/lib/logger'

const log = createLogger('payload-auth-strategy')

/**
 * Better Auth Strategy for Payload CMS
 *
 * This module provides authentication integration between better-auth and Payload CMS.
 * Instead of Payload managing its own sessions, it validates better-auth sessions
 * and maps them to Payload users.
 *
 * Flow:
 * 1. User logs in via better-auth (frontend)
 * 2. better-auth sets session cookie
 * 3. Payload requests include the better-auth session cookie
 * 4. This strategy validates the session and returns the Payload user
 * 5. If no Payload user exists, one is created/synced from better-auth
 */

type UserRole = 'admin' | 'sub-admin' | 'creator' | 'viewer' | 'yunohost_setup'

interface BetterAuthUser {
  id: string
  email: string
  name?: string | null
  role?: string
  emailVerified?: boolean
  image?: string | null
}

interface BetterAuthSession {
  user: BetterAuthUser
  session: {
    id: string
    userId: string
    expiresAt: Date
  }
}

/**
 * Validate better-auth session from request headers
 */
export async function getBetterAuthSession(headers: Headers): Promise<BetterAuthSession | null> {
  try {
    const session = await auth.api.getSession({
      headers,
    })
    return session as BetterAuthSession | null
  } catch (error) {
    log.error({ err: error }, 'Failed to get better-auth session')
    return null
  }
}

/**
 * Find or create a Payload user from better-auth user data
 */
export async function findOrCreatePayloadUser(
  payload: Payload,
  betterAuthUser: BetterAuthUser,
): Promise<{ id: number; email: string; role: string; name?: string | null } | null> {
  try {
    // First, try to find existing user by email
    const existingUsers = await payload.find({
      collection: 'users',
      where: {
        email: { equals: betterAuthUser.email },
      },
      limit: 1,
    })

    if (existingUsers.docs.length > 0) {
      const user = existingUsers.docs[0]

      // Update user if role changed in better-auth
      const betterAuthRole = betterAuthUser.role || 'viewer'
      if (user.role !== betterAuthRole || user.name !== betterAuthUser.name) {
        const updated = await payload.update({
          collection: 'users',
          id: user.id,
          data: {
            role: betterAuthRole as UserRole,
            name: betterAuthUser.name || user.name,
          },
        })
        return {
          id: updated.id,
          email: updated.email,
          role: updated.role,
          name: updated.name,
        }
      }

      return {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
      }
    }

    // Create new Payload user synced from better-auth
    const newUser = await payload.create({
      collection: 'users',
      data: {
        email: betterAuthUser.email,
        name: betterAuthUser.name || betterAuthUser.email.split('@')[0],
        role: (betterAuthUser.role as UserRole) || 'viewer',
        // Generate random password since auth is via better-auth
        password: crypto.randomUUID() + crypto.randomUUID(),
      },
    })

    return {
      id: newUser.id,
      email: newUser.email,
      role: newUser.role,
      name: newUser.name,
    }
  } catch (error) {
    log.error({ err: error }, 'Failed to find/create Payload user')
    return null
  }
}

/**
 * Authenticate request using better-auth session
 * Returns the Payload user if authenticated, null otherwise
 */
export async function authenticateWithBetterAuth(
  payload: Payload,
  headers: Headers,
): Promise<{ id: number; email: string; role: string; name?: string | null } | null> {
  // Get better-auth session
  const session = await getBetterAuthSession(headers)

  if (!session?.user) {
    return null
  }

  // Find or create corresponding Payload user
  return findOrCreatePayloadUser(payload, session.user)
}
