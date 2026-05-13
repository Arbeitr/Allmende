import type { CollectionConfig, Where } from 'payload'
import { checkStorageQuota } from '@/lib/quotas'

export const Media: CollectionConfig = {
  slug: 'media',
  admin: {
    defaultColumns: ['filename', 'alt', 'folder', 'createdAt'],
    group: 'Assets',
  },
  access: {
    read: ({ req: { user } }) => {
      // Admin can see all
      if (user?.role === 'admin') return true
      // yunohost_setup role has no access until TOTP setup is complete
      if (user?.role === 'yunohost_setup') return false
      // Authenticated users can see authenticated + public
      if (user) {
        return {
          or: [{ visibility: { equals: 'public' } }, { visibility: { equals: 'authenticated' } }],
        } as Where
      }
      // Public only for unauthenticated
      return { visibility: { equals: 'public' } } as Where
    },
    // Allow authenticated users to upload media
    create: ({ req: { user } }) => {
      // Admin and creator can upload
      if (user?.role && ['admin', 'creator'].includes(user.role)) {
        return true
      }
      return false
    },
    // Allow users to update their own uploads (admin can update all)
    update: ({ req: { user } }) => {
      if (user?.role === 'admin') return true
      // For non-admins, we'd ideally check ownership, but Media doesn't track that
      // For now, allow creators to update media
      if (user?.role === 'creator') {
        return true
      }
      return false
    },
    // Only admin can delete
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: {
    beforeChange: [
      async ({ req, data, operation }) => {
        if (operation === 'create') {
          const brandId = data?.brand as number | undefined
          const filesize = (req.file?.size ?? data?.filesize ?? 0) as number
          if (brandId && filesize > 0) {
            await checkStorageQuota(req, brandId, filesize)
          }
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      label: 'Alt Text',
      admin: {
        description: 'Describe the image for accessibility',
      },
    },
    {
      name: 'folder',
      type: 'text',
      label: 'Folder',
      admin: {
        description: 'Organize assets into folders (e.g., logos, icons, photos)',
      },
    },
    {
      name: 'tags',
      type: 'array',
      label: 'Tags',
      fields: [
        {
          name: 'tag',
          type: 'text',
        },
      ],
    },
    {
      name: 'visibility',
      type: 'select',
      defaultValue: 'authenticated',
      options: [
        { label: 'Public', value: 'public' },
        { label: 'Authenticated Users', value: 'authenticated' },
        { label: 'Admins Only', value: 'admin' },
      ],
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
    },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      label: 'Brand',
      admin: {
        position: 'sidebar',
        description: 'Associate this media with a brand (for storage quota tracking)',
      },
    },
  ],
  upload: {
    staticDir: 'media',
    mimeTypes: ['image/*', 'application/pdf', 'application/zip'],
    imageSizes: [
      {
        name: 'thumbnail',
        width: 300,
        height: 300,
        position: 'centre',
      },
      {
        name: 'card',
        width: 600,
        height: 400,
        position: 'centre',
      },
      {
        name: 'hero',
        width: 1920,
        height: 1080,
        position: 'centre',
      },
    ],
  },
}
