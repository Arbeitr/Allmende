import type { CollectionConfig } from 'payload'

export const Brands: CollectionConfig = {
  slug: 'brands',
  admin: {
    useAsTitle: 'name',
    description: 'Core brand identity configuration',
  },
  access: {
    read: () => true, // Brand data is public
    create: ({ req }) => req.user?.role === 'admin',
    update: ({ req }) => req.user?.role === 'admin',
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      label: 'Brand Name',
    },
    {
      name: 'tagline',
      type: 'text',
      label: 'Tagline',
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Brand Description',
    },
    {
      name: 'logo',
      type: 'group',
      label: 'Logos',
      fields: [
        {
          name: 'primary',
          type: 'upload',
          relationTo: 'media',
          label: 'Primary Logo',
        },
        {
          name: 'secondary',
          type: 'upload',
          relationTo: 'media',
          label: 'Secondary Logo',
        },
        {
          name: 'icon',
          type: 'upload',
          relationTo: 'media',
          label: 'Icon / Favicon',
        },
        {
          name: 'logomark',
          type: 'upload',
          relationTo: 'media',
          label: 'Logomark (Symbol only)',
        },
      ],
    },
    {
      name: 'mission',
      type: 'richText',
      label: 'Mission Statement',
    },
    {
      name: 'values',
      type: 'array',
      label: 'Brand Values',
      fields: [
        {
          name: 'title',
          type: 'text',
          required: true,
        },
        {
          name: 'description',
          type: 'textarea',
        },
        {
          name: 'icon',
          type: 'text',
          admin: {
            description: 'Tabler icon name (e.g., "heart", "star")',
          },
        },
      ],
    },
  ],
}
