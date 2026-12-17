import type { CollectionConfig, Where } from 'payload'
import { getAccessibleBrandIds } from '@/lib/access/brand-access'
import { isSubAdminOrAbove, isSuperAdmin } from '@/lib/access/roles'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { cleanupOrphanedThumbnail } from '@/lib/hooks/cleanupThumbnail'

export const UserCreations: CollectionConfig = {
  slug: 'user-creations',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'template', 'createdBy', 'status', 'createdAt'],
    description: 'User-generated content from templates',
  },
  access: {
    read: async ({ req }) => {
      if (!req.user) return false
      if (isSuperAdmin(req.user)) return true
      // Sub-admins moderate creations based on templates of accessible brands
      if (isSubAdminOrAbove(req.user)) {
        const brandIds = await getAccessibleBrandIds(req)
        const own: Where = { createdBy: { equals: req.user.id } }
        if (brandIds.length === 0) return own
        return { or: [own, { 'template.brand': { in: brandIds } }] } as Where
      }
      return { createdBy: { equals: req.user.id } }
    },
    create: ({ req }) => !!req.user && req.user.role !== 'yunohost_setup',
    update: ({ req }) => {
      if (!req.user) return false
      if (isSuperAdmin(req.user)) return true
      return { createdBy: { equals: req.user.id } }
    },
    delete: ({ req }) => {
      if (!req.user) return false
      if (isSuperAdmin(req.user)) return true
      return { createdBy: { equals: req.user.id } }
    },
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      hooks: { beforeDuplicate: [appendCopyOnDuplicate] },
      label: 'Creation Name',
      admin: {
        description: 'Name for this creation',
      },
    },
    {
      name: 'template',
      type: 'relationship',
      relationTo: 'templates',
      required: true,
      label: 'Source Template',
    },
    {
      name: 'canvasData',
      type: 'json',
      required: true,
      label: 'Fabric.js Canvas JSON',
      admin: {
        description: 'The modified canvas data',
      },
    },
    {
      name: 'thumbnail',
      type: 'upload',
      relationTo: 'media',
      label: 'Thumbnail',
      admin: {
        description: 'Auto-generated preview image',
      },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Final', value: 'final' },
        { label: 'Exported', value: 'exported' },
      ],
    },
    {
      name: 'exports',
      type: 'array',
      label: 'Export History',
      fields: [
        {
          name: 'format',
          type: 'select',
          options: [
            { label: 'PNG', value: 'png' },
            { label: 'JPG', value: 'jpg' },
            { label: 'PDF', value: 'pdf' },
            { label: 'SVG', value: 'svg' },
          ],
        },
        {
          name: 'file',
          type: 'upload',
          relationTo: 'media',
        },
        {
          name: 'exportedAt',
          type: 'date',
        },
      ],
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      label: 'Created By',
      access: {
        update: () => false,
      },
      admin: {
        readOnly: true,
      },
    },
  ],
  hooks: {
    beforeChange: [
      ({ req, data, operation }) => {
        if (operation === 'create' && req.user) {
          data.createdBy = req.user.id
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req, context }) => {
        if (context.skipThumbnailCleanup) return doc

        const oldId =
          typeof previousDoc?.thumbnail === 'object'
            ? previousDoc?.thumbnail?.id
            : previousDoc?.thumbnail
        const newId = typeof doc.thumbnail === 'object' ? doc.thumbnail?.id : doc.thumbnail

        if (oldId && oldId !== newId) {
          await cleanupOrphanedThumbnail(req, oldId, 'creation-thumbnails')
        }

        return doc
      },
    ],
    beforeDelete: [
      async ({ req, id, context }) => {
        if (context.skipThumbnailCleanup) return

        const creation = await req.payload.findByID({
          collection: 'user-creations',
          id,
          depth: 0,
          req,
        })

        const thumbnailId =
          typeof creation.thumbnail === 'object' ? creation.thumbnail?.id : creation.thumbnail

        if (thumbnailId) {
          await cleanupOrphanedThumbnail(req, thumbnailId, 'creation-thumbnails')
        }
      },
    ],
  },
}
