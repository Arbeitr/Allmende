'use client'

import { createAuthClient } from 'better-auth/react'
import { adminClient, twoFactorClient, genericOAuthClient } from 'better-auth/client/plugins'

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  plugins: [
    // Admin plugin for user management
    // Enables: admin.createUser, admin.listUsers, admin.setRole, etc.
    adminClient(),

    // Two-factor authentication client plugin
    // Enables: twoFactor.enable, twoFactor.disable, twoFactor.verify, etc.
    twoFactorClient(),

    // Generic OAuth client plugin
    // Enables: authClient.signIn.oauth2() for YunoHost SSO
    genericOAuthClient(),
  ],
})

// Export commonly used functions
export const { signIn, signUp, signOut, useSession, getSession } = authClient

// Export two-factor authentication functions
export const twoFactor = authClient.twoFactor
