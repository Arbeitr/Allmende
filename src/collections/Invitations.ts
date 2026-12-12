import type { CollectionConfig } from 'payload'
import { generateInvitationToken } from '@/lib/invitation-token'
import { isSuperAdmin } from '@/lib/access/roles'
import { checkInvitationRateLimit } from '@/lib/quotas'

/**
 * Invitations Collection
 *
 * Allows admins/creators to invite users to the platform via email.
 * Invitations have a unique token (stored only as a SHA-256 hash), expiry, and optional brand/role assignment.
 *
 * Flow:
 * 1. Admin creates invitation (auto-generates token, sends email via Resend)
 * 2. Invitee clicks link → lands on /register?token=xxx
 * 3. Registration page pre-fills email, validates token, creates account
 * 4. Token is marked as accepted
 */
export const Invitations: CollectionConfig = {
  slug: 'invitations',
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'role', 'status', 'invitedBy', 'createdAt'],
    group: 'System',
    description: 'User invitations to the platform',
    hidden: ({ user }) => !isSuperAdmin(user as { role?: string }),
  },
  access: {
    read: ({ req: { user } }) => {
      if (!user) return false
      if (isSuperAdmin(user)) return true
      return { invitedBy: { equals: user.id } }
    },
    create: ({ req: { user } }) => isSuperAdmin(user),
    update: ({ req: { user } }) => isSuperAdmin(user),
    delete: ({ req: { user } }) => isSuperAdmin(user),
  },
  fields: [
    {
      name: 'email',
      type: 'email',
      required: true,
      label: 'Invitee Email',
    },
    {
      name: 'isYunohostUser',
      type: 'checkbox',
      defaultValue: false,
      label: 'SSO User (OIDC)',
      admin: {
        description:
          'Check if user will authenticate via OIDC single sign-on (Pocket-ID) with passkeys. Name fields will be required.',
      },
    },
    {
      name: 'firstName',
      type: 'text',
      label: 'First Name',
      admin: {
        condition: (data) => data.isYunohostUser === true,
        description: 'Required for SSO users (Pocket-ID account creation)',
      },
      validate: (value: unknown, { data }: { data: any }) => {
        if (data.isYunohostUser && !value) {
          return 'First name is required for SSO users'
        }
        return true
      },
    },
    {
      name: 'lastName',
      type: 'text',
      label: 'Last Name',
      admin: {
        condition: (data) => data.isYunohostUser === true,
        description: 'Required for SSO users (Pocket-ID account creation)',
      },
      validate: (value: unknown, { data }: { data: any }) => {
        if (data.isYunohostUser && !value) {
          return 'Last name is required for SSO users'
        }
        return true
      },
    },
    {
      name: 'pocketIdUserId',
      type: 'text',
      label: 'PocketID User ID',
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'PocketID user ID (cleared after acceptance)',
      },
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'viewer',
      options: [
        { label: 'Sub-Admin', value: 'sub-admin' },
        { label: 'Creator', value: 'creator' },
        { label: 'Viewer', value: 'viewer' },
      ],
      label: 'Assigned Role',
      admin: {
        description: 'Role the user will receive upon registration',
      },
    },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      label: 'Brand',
      admin: {
        description: 'Optional: auto-add user as member of this brand',
      },
    },
    {
      name: 'tokenHash',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      access: {
        read: () => false,
      },
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'SHA-256 of the invitation token (the raw token is only sent to the invitee)',
      },
    },
    {
      name: 'acceptedBy',
      type: 'text',
      label: 'Accepted By (user id)',
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Accepted', value: 'accepted' },
        { label: 'Revoked', value: 'revoked' },
        { label: 'Expired', value: 'expired' },
        { label: 'Failed', value: 'failed' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'expiresAt',
      type: 'date',
      required: true,
      label: 'Expires At',
      admin: {
        readOnly: true,
        position: 'sidebar',
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'invitedBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Invited By',
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
    },
    {
      name: 'acceptedAt',
      type: 'date',
      label: 'Accepted At',
      admin: {
        readOnly: true,
        position: 'sidebar',
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, operation, req }) => {
        if (operation === 'create') {
          // Enforce rate limit within Payload's transaction context (second layer after API route check)
          if (req.user) {
            await checkInvitationRateLimit(req, req.user.id as number)
          }

          // Routes that email the invitation set tokenHash themselves; otherwise the
          // invitation gets an unguessable hash and needs a resend to become usable.
          if (!data.tokenHash) data.tokenHash = generateInvitationToken().tokenHash
          // Set expiry to 7 days from now
          const expires = new Date()
          expires.setDate(expires.getDate() + 7)
          data.expiresAt = expires.toISOString()
        }
        return data
      },
    ],
  },
  timestamps: true,
}
