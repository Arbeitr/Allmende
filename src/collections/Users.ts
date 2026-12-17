import type { CollectionConfig } from 'payload'
import { isSuperAdmin, isSubAdminOrAbove } from '@/lib/access/roles'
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
    hidden: ({ user }) => !isSuperAdmin(user as { role?: string }),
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
    beforeDelete: [
      async ({ id, req }) => {
        // Cascade delete/update related records BEFORE the user is deleted
        // so that failure here prevents the delete (atomicity via shared req transaction).
        // GDPR right to erasure.

        // Delete user creations
        await req.payload.delete({
          collection: 'user-creations',
          where: { createdBy: { equals: id } },
          req,
        })

        // Delete templates created by user
        await req.payload.delete({
          collection: 'templates',
          where: { createdBy: { equals: id } },
          req,
        })

        // Remove user from brand members arrays
        const brandsWithUser = await req.payload.find({
          collection: 'brands',
          where: { members: { contains: id } },
          limit: 0,
          depth: 0,
          req,
        })
        for (const brand of brandsWithUser.docs) {
          const currentMembers = (brand.members as (number | { id: number })[]) || []
          await req.payload.update({
            collection: 'brands',
            id: brand.id,
            data: {
              members: currentMembers.filter((m) => {
                const memberId = typeof m === 'object' ? m.id : m
                return memberId !== id
              }),
            },
            req,
          })
        }

        // Nullify approver on downloadable assets
        const assetsWithApprover = await req.payload.find({
          collection: 'downloadable-assets',
          where: { 'license.approver': { equals: id } },
          limit: 0,
          depth: 0,
          req,
        })
        for (const asset of assetsWithApprover.docs) {
          const license = (asset.license as Record<string, unknown>) || {}
          await req.payload.update({
            collection: 'downloadable-assets',
            id: asset.id,
            data: { license: { ...license, approver: null } },
            req,
          })
        }
      },
    ],
    afterDelete: [
      async ({ doc, context }) => {
        // Skip WordPress sync if deletion was triggered by better-auth (already synced)
        if (context?.syncedFromBetterAuth) {
          return
        }

        // Best-effort: sync deletion to WordPress
        await syncDeleteToWordPress({ email: doc.email, id: doc.id })
      },
    ],
  },
  access: {
    // Controls admin panel login; sub-admins still need panel access for other collections
    admin: ({ req }) => isSubAdminOrAbove(req.user),
    // Only super-admins can read, create, update or delete user records
    read: ({ req: { user } }) => isSuperAdmin(user),
    create: ({ req: { user } }) => isSuperAdmin(user),
    update: ({ req: { user } }) => isSuperAdmin(user),
    delete: ({ req: { user } }) => isSuperAdmin(user),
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
        { label: 'Super-Admin', value: 'admin' },
        { label: 'Sub-Admin', value: 'sub-admin' },
        { label: 'Creator', value: 'creator' },
        { label: 'Viewer', value: 'viewer' },
        { label: 'SSO Setup (pending TOTP)', value: 'yunohost_setup' },
      ],
      admin: {
        readOnly: true,
        description:
          'Read-only. The role is owned by better-auth and synced here on every request. Change roles on the dashboard users page (/dashboard/users).',
      },
      access: {
        // better-auth is the source of truth; edits here would be reverted on the next request
        update: () => false,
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
