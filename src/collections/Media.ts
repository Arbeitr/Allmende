import type { CollectionConfig, Where } from 'payload'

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
      // Authenticated users can see authenticated + public
      if (user) {
        return {
          or: [
            { visibility: { equals: 'public' } },
            { visibility: { equals: 'authenticated' } },
          ],
        } as Where
      }
      // Public only for unauthenticated
      return { visibility: { equals: 'public' } } as Where
    },
    // Allow authenticated users to upload media
    create: ({ req: { user } }) => {
      // Admin, creator, and editor can upload
      if (user?.role && ['admin', 'creator', 'editor'].includes(user.role)) {
        return true
      }
      return false
    },
    // Allow users to update their own uploads (admin can update all)
    update: ({ req: { user } }) => {
      if (user?.role === 'admin') return true
      // For non-admins, we'd ideally check ownership, but Media doesn't track that
      // For now, allow creators to update media
      if (user?.role && ['creator', 'editor'].includes(user.role)) {
        return true
      }
      return false
    },
    // Only admin can delete
    delete: ({ req: { user } }) => user?.role === 'admin',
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
