import type { CollectionConfig } from 'payload'

/**
 * Users Collection
 * 
 * This collection is used by Payload CMS for admin panel authentication.
 * The primary user management is done via better-auth (see src/lib/auth.ts).
 * 
 * Role mapping between better-auth and Payload:
 * - admin → admin (full access)
 * - creator → creator (can create/edit content)
 * - viewer → viewer (read-only access)
 * 
 * Users are synced from better-auth via the payload-bridge endpoint.
 */
export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'role', 'createdAt'],
  },
  auth: true,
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
  ],
}
