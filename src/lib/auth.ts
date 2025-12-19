import { betterAuth } from "better-auth"
import { admin } from "better-auth/plugins"
import { Pool } from "pg"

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
  
  // Plugins
  plugins: [
    // Admin plugin for user management
    // Enables: createUser, listUsers, setRole, banUser, etc.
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
