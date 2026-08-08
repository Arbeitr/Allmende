import type { CollectionConfig } from 'payload'
import { randomUUID } from 'crypto'
import path from 'path'
import { checkStorageQuota } from '@/lib/quotas'
import { mediaRead } from '@/lib/access/brand-access'
import { isCreatorOrAbove, isSubAdminOrAbove } from '@/lib/access/roles'

export const Media: CollectionConfig = {
  slug: 'media',
  admin: {
    defaultColumns: ['filename', 'alt', 'folder', 'createdAt'],
    group: 'Assets',
  },
  access: {
    read: mediaRead,
    create: ({ req: { user } }) => isCreatorOrAbove(user),
    update: ({ req: { user } }) => isSubAdminOrAbove(user) || user?.role === 'creator',
    // Only admin can delete
    delete: ({ req: { user } }) => user?.role === 'admin',
  },
  hooks: {
    beforeOperation: [
      async ({ args, operation }) => {
        if ((operation === 'create' || operation === 'update') && args.req?.file) {
          const ext = path.extname(args.req.file.name)
          args.req.file.name = `${randomUUID()}${ext}`
        }
        return args
      },
    ],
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
    mimeTypes: ['image/*', 'application/pdf', 'application/zip', 'application/postscript'],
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
