import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { admin, twoFactor, genericOAuth } from 'better-auth/plugins'
import { Pool } from 'pg'
import { hashInvitationToken } from './invitation-token'
import { syncDeleteToWordPress, syncSessionInvalidationToWordPress } from './wordpress-sync'
import { generateEmergencyCredentials, formatBackupCodesForDisplay } from './emergency-tokens'
import { syncEmergencyCredentialsToWordPress } from './wordpress-sync'
import {
  sendVerificationEmail as sendVerificationMail,
  sendPasswordResetEmail,
  sendEmergencyCredentialsEmail,
} from './email'

import { createLogger, hashIdentifier } from '@/lib/logger'

const log = createLogger('auth')

export const auth = betterAuth({
  database: new Pool({
    connectionString: process.env.DATABASE_URI,
  }),

  // Base configuration
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,

  // Email and password authentication
  emailAndPassword: {
    enabled: true,
    // Require email verification in production (emails sent via Resend)
    requireEmailVerification: process.env.NODE_ENV === 'production',
    // Send password reset email
    async sendResetPassword({ user, url }) {
      await sendPasswordResetEmail(user.email, url)
    },
    // Send email verification
    async sendVerificationEmail({ user, url }: { user: { email: string }; url: string }) {
      await sendVerificationMail(user.email, url)
    },
  },

  // Emergency credentials are only pushed to WordPress once the address is verified
  emailVerification: {
    async afterEmailVerification(user) {
      await generateAndSyncEmergencyCredentials(user.id, user.email)
    },
  },

  // Session configuration
  session: {
    // Session expires in 7 days
    expiresIn: 60 * 60 * 24 * 7,
    // Update session on each request if within 1 day of expiry
    updateAge: 60 * 60 * 24,
    // Use secure cookies in production
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5 minutes
    },
  },

  // Account linking — allow OIDC SSO to attach to an existing credential account
  // with the same email address. Without this, better-auth returns /?error=unauthorized
  // when the Pocket-ID email matches an already-registered credential user.
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['yunohost'],
    },
  },

  // User configuration
  user: {
    // Additional fields for Brand Platform
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'viewer',
        input: false, // Don't allow setting via sign-up
      },
      // 2FA enforcement timestamp - when user must enable 2FA by
      twoFactorEnforcedAt: {
        type: 'number',
        required: false,
        input: false,
      },
      // Last 2FA nag dismissal timestamp
      lastTwoFactorNag: {
        type: 'number',
        required: false,
        input: false,
      },
      // Remaining backup codes count (synced from WordPress telemetry)
      remainingBackupCodes: {
        type: 'number',
        required: false,
        defaultValue: 10,
        input: false,
      },
    },
  },

  // Database hooks for user lifecycle events
  databaseHooks: {
    user: {
      delete: {
        before: async (user) => {
          // Sync deletion to WordPress
          await syncDeleteToWordPress({ email: user.email, id: user.id })

          // Also delete from Payload CMS to keep systems in sync
          try {
            const { getPayload } = await import('payload')
            const config = await import('@payload-config')
            const payload = await getPayload({ config: config.default })

            // Find Payload user by email
            const payloadUsers = await payload.find({
              collection: 'users',
              where: { email: { equals: user.email } },
              limit: 1,
            })

            // Delete Payload user with context flag to prevent double-sync
            for (const payloadUser of payloadUsers.docs) {
              await payload.delete({
                collection: 'users',
                id: payloadUser.id,
                context: { syncedFromBetterAuth: true },
              })
            }
          } catch (error) {
            log.error({ err: error }, 'Failed to delete Payload user')
            // Don't block better-auth deletion if Payload sync fails
          }

          // Return true to allow the deletion to proceed
          return true
        },
      },
      create: {
        after: async (user) => {
          // Unverified sign-ups are synced after email verification or invitation acceptance
          if (!user.emailVerified) return
          await generateAndSyncEmergencyCredentials(user.id, user.email)
        },
      },
    },
  },

  // Plugins
  plugins: [
    // Admin plugin for user management
    // Enables: createUser, listUsers, setRole, banUser, removeUser, etc.
    admin({
      defaultRole: 'viewer',
      adminRoles: ['admin'],
    }),

    // Two-Factor Authentication plugin
    // Supports TOTP (authenticator apps) and backup codes
    twoFactor({
      issuer: 'Brand Platform',
      // TOTP configuration
      totpOptions: {
        // Use 6-digit codes with 30-second window
        digits: 6,
        period: 30,
      },
      // Backup codes configuration
      backupCodeOptions: {
        amount: 10,
        length: 10,
      },
      // Skip 2FA for trusted devices (30 days)
      skipVerificationOnEnable: false,
    }),

    // OIDC SSO (e.g. Pocket-ID); "yunohost" identifiers are legacy names for this generic provider
    // Only registered when env vars are present
    ...(process.env.YUNOHOST_OIDC_DISCOVERY_URL
      ? [
          genericOAuth({
            config: [
              {
                providerId: 'yunohost',
                discoveryUrl: process.env.YUNOHOST_OIDC_DISCOVERY_URL,
                clientId: process.env.YUNOHOST_OIDC_CLIENT_ID!,
                clientSecret: process.env.YUNOHOST_OIDC_CLIENT_SECRET!,
                pkce: true,
                // Keep the callback URL registered at the OIDC provider (see rewrite in next.config.mjs)
                redirectURI: `${process.env.BETTER_AUTH_URL}/api/auth/oauth2/callback/yunohost`,
                scopes: ['openid', 'email', 'profile'],
                // Allow JIT provisioning for new SSO users
                disableImplicitSignUp: false,
                mapProfileToUser: (profile: Record<string, unknown>) => {
                  if (!profile.email) {
                    throw new APIError('BAD_REQUEST', {
                      message: 'OIDC profile missing email claim',
                    })
                  }
                  // Users are managed by the OIDC provider.
                  // All authenticated users are trusted — treat email as verified.
                  return { emailVerified: true }
                },
              },
            ],
          }),
        ]
      : []),
  ],

  // Redirect OAuth errors (e.g. PKCE mismatch, token exchange failure) to the
  // login page instead of better-auth's built-in production fallback (/?error=...).
  // This covers early-phase errors that fire before the OAuth state is parsed.
  onAPIError: {
    errorURL: '/login?yunohost_error=sso_failed',
  },

  // Advanced configuration for SSO
  // This allows WordPress and other systems to authenticate
  advanced: {
    // Enable cross-subdomain cookies for SSO in production
    crossSubDomainCookies: {
      enabled: process.env.NODE_ENV === 'production',
      domain: process.env.SSO_COOKIE_DOMAIN, // e.g., ".yourdomain.com"
    },
  },

  // Hooks for intercepting auth events
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // The platform is invite-only: email sign-up requires a valid pending invitation
      if (ctx.path === '/sign-up/email') {
        await assertValidSignUpInvitation(ctx.body?.invitationToken, ctx.body?.email)
      }

      // Validate password complexity on sign-up, password change, and password reset
      const passwordPaths = ['/sign-up/email', '/change-password', '/reset-password/verify']

      if (!passwordPaths.includes(ctx.path)) {
        return
      }

      const password = ctx.body?.password || ctx.body?.newPassword
      if (typeof password !== 'string') {
        return
      }

      // Min 12 chars, at least one uppercase, one lowercase, one number
      const hasMinLength = password.length >= 12
      const hasUppercase = /[A-Z]/.test(password)
      const hasLowercase = /[a-z]/.test(password)
      const hasNumber = /\d/.test(password)

      if (!hasMinLength || !hasUppercase || !hasLowercase || !hasNumber) {
        throw new APIError('BAD_REQUEST', {
          message:
            'Password must be at least 12 characters and include uppercase, lowercase, and a number',
        })
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      // Match password change and reset endpoints
      const isPasswordChange =
        ctx.path === '/change-password' ||
        ctx.path === '/reset-password' ||
        ctx.path === '/reset-password/verify'

      if (!isPasswordChange) {
        return
      }

      // After password change, invalidate WordPress sessions
      // and regenerate emergency credentials
      const user = ctx.context?.session?.user
      if (user?.email) {
        log.info(
          { user: hashIdentifier(user.email) },
          'Password changed for , invalidating WordPress sessions',
        )

        // Invalidate WordPress sessions
        await syncSessionInvalidationToWordPress(user.email)

        // Regenerate emergency credentials (old token is now invalid conceptually)
        await generateAndSyncEmergencyCredentials(user.id, user.email)
      }
    }),
  },
})

async function assertValidSignUpInvitation(token: unknown, email: unknown): Promise<void> {
  const denied = () =>
    new APIError('FORBIDDEN', { message: 'Registration requires a valid invitation' })

  if (typeof token !== 'string' || token.length !== 64 || typeof email !== 'string') throw denied()

  const { getPayload } = await import('payload')
  const config = await import('@payload-config')
  const payload = await getPayload({ config: config.default })

  const result = await payload.find({
    collection: 'invitations',
    where: {
      and: [
        { tokenHash: { equals: hashInvitationToken(token) } },
        { status: { equals: 'pending' } },
      ],
    },
    limit: 1,
    depth: 0,
  })
  const invitation = result.docs[0]

  if (
    !invitation ||
    invitation.isYunohostUser ||
    new Date(invitation.expiresAt) < new Date() ||
    invitation.email.trim().toLowerCase() !== email.trim().toLowerCase()
  ) {
    throw denied()
  }
}

/**
 * Generate emergency credentials and sync to WordPress
 *
 * Called on:
 * - New user creation
 * - Password change
 * - Explicit regeneration request
 * - When backup codes are depleted
 */
async function generateAndSyncEmergencyCredentials(_userId: string, email: string): Promise<void> {
  try {
    const credentials = generateEmergencyCredentials()

    // Sync hashes to WordPress
    await syncEmergencyCredentialsToWordPress({
      email,
      backupCodeHashes: credentials.backupCodes.hashes,
      backupCodeSalt: credentials.backupCodes.salt,
    })

    // Log the generated credentials (in production, send via secure email)
    if (process.env.NODE_ENV !== 'production') {
      log.info({ user: hashIdentifier(email) }, 'Generated emergency credentials')
      log.info(
        { codes: formatBackupCodesForDisplay(credentials.backupCodes.codes) },
        'Backup codes:\n',
      )
    }

    // Send emergency credentials to user via email
    try {
      await sendEmergencyCredentialsEmail(email, '', credentials.backupCodes.codes)
    } catch (emailError) {
      log.error(
        { err: emailError, user: hashIdentifier(email) },
        'Failed to email emergency credentials to',
      )
    }
  } catch (error) {
    log.error(
      { err: error, user: hashIdentifier(email) },
      'Failed to generate emergency credentials for',
    )
  }
}

// Export function for external use (e.g., from API routes)
export { generateAndSyncEmergencyCredentials }

// Export types for use in the application
export type Session = typeof auth.$Infer.Session
export type User = typeof auth.$Infer.Session.user
