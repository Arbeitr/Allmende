import type { CollectionConfig, Where } from 'payload'
import { appendCopyOnDuplicate } from '@/lib/hooks/appendCopyOnDuplicate'
import { getAccessibleBrandIds } from '@/lib/access/brand-access'
import { isSubAdminOrAbove } from '@/lib/access/roles'

export const ComponentLibraries: CollectionConfig = {
  slug: 'component-libraries',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'brand', 'category', 'updatedAt'],
    description: 'Reusable brand components for template building',
  },
  access: {
    read: async ({ req }) => {
      if (isSubAdminOrAbove(req.user)) return true

      const brandIds = await getAccessibleBrandIds(req)
      const brandConstraint: Where = { brand: { in: brandIds } }

      if (req.user) return brandConstraint

      return {
        and: [{ _status: { equals: 'published' } }, brandConstraint],
      } as Where
    },
    create: ({ req }) => ['admin', 'sub-admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'sub-admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => {
      if (!req.user) return false
      if (req.user.role === 'admin') return true
      if (['sub-admin', 'creator'].includes(req.user.role || ''))
        return { createdBy: { equals: req.user.id } }
      return false
    },
  },
  hooks: {
    beforeChange: [
      async ({ req, data, operation }) => {
        if (operation === 'create' && req.user) data.createdBy = req.user.id
        return data
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      hooks: { beforeDuplicate: [appendCopyOnDuplicate] },
      label: 'Component Name',
    },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      required: true,
      label: 'Brand',
      admin: {
        description: 'The brand this component belongs to',
      },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      options: [
        { label: 'Header', value: 'header' },
        { label: 'Footer', value: 'footer' },
        { label: 'Card', value: 'card' },
        { label: 'Button', value: 'button' },
        { label: 'Social', value: 'social' },
        { label: 'Custom', value: 'custom' },
      ],
      defaultValue: 'custom',
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Description',
    },
    {
      name: 'canvasData',
      type: 'json',
      required: true,
      label: 'Canvas Data',
      admin: {
        description: 'Fabric.js Group serialization data',
      },
    },
    {
      name: 'overridableFields',
      type: 'array',
      label: 'Overridable Fields',
      admin: {
        description: 'Define which properties users can customize in this component',
      },
      fields: [
        {
          name: 'objectId',
          type: 'text',
          required: true,
          label: 'Object ID',
          admin: {
            description: 'Fabric.js object name/id within the group',
          },
        },
        {
          name: 'allowedProperties',
          type: 'select',
          hasMany: true,
          options: [
            { label: 'Text Content', value: 'text' },
            { label: 'Fill Color', value: 'fill' },
            { label: 'Font Family', value: 'fontFamily' },
            { label: 'Font Size', value: 'fontSize' },
            { label: 'Image Source', value: 'src' },
          ],
          label: 'Allowed Properties',
        },
      ],
    },
    {
      name: 'thumbnail',
      type: 'upload',
      relationTo: 'media',
      label: 'Thumbnail',
      admin: {
        description: 'Preview image for the component library panel',
      },
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Created By',
      admin: { readOnly: true },
    },
  ],
}
