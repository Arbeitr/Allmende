import { betterAuth } from "better-auth"
import { admin } from "better-auth/plugins"
import { Pool } from "pg"
import { syncDeleteToWordPress } from "./wordpress-sync"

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
    // Require email verification in production
    requireEmailVerification: process.env.NODE_ENV === "production",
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
  
  // User configuration
  user: {
    // Additional fields for Brand Platform
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "viewer",
        input: false, // Don't allow setting via sign-up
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
            const { getPayload } = await import("payload")
            const config = await import("@payload-config")
            const payload = await getPayload({ config: config.default })
            
            // Find Payload user by email
            const payloadUsers = await payload.find({
              collection: "users",
              where: { email: { equals: user.email } },
              limit: 1,
            })
            
            // Delete Payload user with context flag to prevent double-sync
            for (const payloadUser of payloadUsers.docs) {
              await payload.delete({
                collection: "users",
                id: payloadUser.id,
                context: { syncedFromBetterAuth: true },
              })
            }
          } catch (error) {
            console.error("[better-auth] Failed to delete Payload user:", error)
            // Don't block better-auth deletion if Payload sync fails
          }
          
          // Return true to allow the deletion to proceed
          return true
        },
      },
    },
  },
  
  // Plugins
  plugins: [
    // Admin plugin for user management
    // Enables: createUser, listUsers, setRole, banUser, removeUser, etc.
    admin({
      defaultRole: "viewer",
      adminRoles: ["admin"],
    }),
  ],
  
  // Advanced configuration for SSO
  // This allows WordPress and other systems to authenticate
  advanced: {
    // Enable cross-subdomain cookies for SSO in production
    crossSubDomainCookies: {
      enabled: process.env.NODE_ENV === "production",
      domain: process.env.SSO_COOKIE_DOMAIN, // e.g., ".yourdomain.com"
    },
  },
})

// Export types for use in the application
export type Session = typeof auth.$Infer.Session
export type User = typeof auth.$Infer.Session.user
