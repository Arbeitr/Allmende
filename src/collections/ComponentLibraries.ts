import type { CollectionConfig, Where } from 'payload'

export const ComponentLibraries: CollectionConfig = {
  slug: 'component-libraries',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'brand', 'category', 'updatedAt'],
    description: 'Reusable brand components for template building',
  },
  access: {
    read: ({ req }) => {
      if (req.user?.role === 'admin') return true
      if (req.user) return true
      return { _status: { equals: 'published' } } as Where
    },
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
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
  ],
}
