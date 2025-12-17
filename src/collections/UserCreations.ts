import type { CollectionConfig } from 'payload'

export const UserCreations: CollectionConfig = {
  slug: 'user-creations',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'template', 'createdBy', 'status', 'createdAt'],
    description: 'User-generated content from templates',
  },
  access: {
    read: ({ req }) => {
      if (!req.user) return false
      // Users can only see their own creations, admins can see all
      if (req.user.role === 'admin') return true
      return { createdBy: { equals: req.user.id } }
    },
    create: ({ req }) => !!req.user,
    update: ({ req }) => {
      if (!req.user) return false
      if (req.user.role === 'admin') return true
      return { createdBy: { equals: req.user.id } }
    },
    delete: ({ req }) => {
      if (!req.user) return false
      if (req.user.role === 'admin') return true
      return { createdBy: { equals: req.user.id } }
    },
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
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
  },
}
