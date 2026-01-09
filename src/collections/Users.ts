import type { CollectionConfig } from 'payload'
import { syncDeleteToWordPress, syncEmailChangeToWordPress } from '../lib/wordpress-sync'

/**
 * Users Collection
 * 
 * This collection is used by Payload CMS for admin panel authentication.
 * The primary user management is done via better-auth (see src/lib/auth.ts).
 * 
 * Authentication Flow:
 * 1. Users authenticate via better-auth on the frontend
 * 2. better-auth session is validated via custom strategies
 * 3. Payload users are auto-synced from better-auth
 * 
 * Role mapping (unified across better-auth, Payload, WordPress):
 * - admin → full access to everything
 * - creator → can create/edit content
 * - viewer → read-only access
 * 
 * User Deletion Sync:
 * - When deleted via Payload Admin: afterDelete hook syncs to WordPress
 * - When deleted via better-auth: databaseHooks in auth.ts handles sync
 * - Context flag 'syncedFromBetterAuth' prevents double-sync
 */
export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'role', 'createdAt'],
  },
  auth: {
    // Keep local strategy for admin panel fallback
    // Custom authentication strategies
    strategies: [
      {
        name: 'better-auth',
        authenticate: async ({ payload, headers }) => {
          // Import dynamically to avoid circular dependency
          const { authenticateWithBetterAuth } = await import('../lib/payload-auth-strategy')
          
          const authResult = await authenticateWithBetterAuth(payload, headers)
          
          if (authResult) {
            // Fetch the full user from database to satisfy type requirements
            const fullUser = await payload.findByID({
              collection: 'users',
              id: authResult.id,
            })
            
            if (fullUser) {
              return {
                user: {
                  ...fullUser,
                  collection: 'users' as const,
                  _strategy: 'better-auth',
                },
              }
            }
          }
          
          return { user: null }
        },
      },
    ],
  },
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, operation }) => {
        // Only sync email changes on update
        if (operation !== 'update' || !originalDoc?.email || !data?.email) {
          return data
        }
        
        // Skip if email hasn't changed
        if (originalDoc.email === data.email) {
          return data
        }
        
        // Sync email change to WordPress
        await syncEmailChangeToWordPress({
          oldEmail: originalDoc.email,
          newEmail: data.email,
        })
        
        return data
      },
    ],
    afterDelete: [
      async ({ doc, context }) => {
        // Skip if deletion was triggered by better-auth (already synced)
        if (context?.syncedFromBetterAuth) {
          return
        }
        
        // Sync deletion to WordPress
        await syncDeleteToWordPress({ email: doc.email, id: doc.id })
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Full Name',
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'viewer',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Creator', value: 'creator' },
        { label: 'Viewer', value: 'viewer' },
      ],
      access: {
        // Only admins can change roles
        update: ({ req }) => req.user?.role === 'admin',
      },
    },
    {
      name: 'avatar',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'betterAuthId',
      type: 'text',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'ID from better-auth (auto-synced)',
      },
      index: true,
    },
  ],
}
