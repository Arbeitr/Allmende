# Collections

Related: `authentication.instructions.md`, `template-system.instructions.md`, `AGENTS.md#collections`

## Collection Relationships

```
Brands (core identity)
├── ColorPalettes (brand → brands)
├── TypographySpecs (brand → brands)
├── LogoSets (brand → brands)
├── Templates (brand → brands)
├── DownloadableAssets (brand → brands)
└── Guidelines (brand → brands)

Templates
├── brand → Brands
├── thumbnail → Media
├── createdBy → Users
├── editableElements.constraints.allowedColors → ColorPalettes
└── editableElements.constraints.allowedFonts → TypographySpecs

DownloadableAssets
├── brand → Brands
├── previewImage → Media
├── templateFiles[].file → Media
├── license.approver → Users
└── versioning.relatedAssets → DownloadableAssets (self-reference)

UserCreations
├── template → Templates
├── thumbnail → Media
├── createdBy → Users
└── exports[].file → Media

Guidelines
├── featuredImage → Media
├── sections[].colorPaletteRef → ColorPalettes
├── sections[].typographyRef → TypographySpecs
├── sections[].logoRef → LogoSets
├── sections[].downloadableAssetsRef → DownloadableAssets
└── sections[].downloads[].file → Media
```

## Collection Summary

| Collection | Slug | Purpose | Access Pattern |
|------------|------|---------|----------------|
| Users | `users` | Auth-enabled, roles | Auth required |
| Media | `media` | Uploads (images, files) | Visibility-based |
| Brands | `brands` | Core brand identity | Public read, admin write |
| ColorPalettes | `color-palettes` | Brand colors | Public read, editor+ write |
| TypographySpecs | `typography-specs` | Font configs | Public read, editor+ write |
| LogoSets | `logo-sets` | Logo variants | Public read, admin write |
| Templates | `templates` | Marketing templates | Published=public, draft=owner |
| DownloadableAssets | `downloadable-assets` | Downloadable files (InDesign, etc.) | Public read, editor+ write |
| Guidelines | `guidelines` | Brand usage docs | Visibility-based |
| UserCreations | `user-creations` | User template instances | Owner-scoped |

## Users

```typescript
// src/collections/Users.ts
{
  slug: 'users',
  auth: true,
  admin: { useAsTitle: 'email' },
  fields: [
    { name: 'name', type: 'text' },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'viewer',
      options: ['admin', 'editor', 'viewer'],
      access: { update: ({ req }) => req.user?.role === 'admin' },
    },
    { name: 'avatar', type: 'upload', relationTo: 'media' },
  ],
}
```

## Brands

```typescript
// src/collections/Brands.ts
{
  slug: 'brands',
  admin: { useAsTitle: 'name' },
  access: {
    read: () => true,
    create: ({ req }) => req.user?.role === 'admin',
    update: ({ req }) => req.user?.role === 'admin',
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'tagline', type: 'text' },
    { name: 'description', type: 'textarea' },
    {
      name: 'logo',
      type: 'group',
      fields: [
        { name: 'primary', type: 'upload', relationTo: 'media' },
        { name: 'secondary', type: 'upload', relationTo: 'media' },
        { name: 'icon', type: 'upload', relationTo: 'media' },
        { name: 'logomark', type: 'upload', relationTo: 'media' },
      ],
    },
    { name: 'mission', type: 'richText' },
    {
      name: 'values',
      type: 'array',
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'description', type: 'textarea' },
        { name: 'icon', type: 'text' },  // Tabler icon name
      ],
    },
  ],
}
```

## ColorPalettes

```typescript
// src/collections/ColorPalettes.ts
{
  slug: 'color-palettes',
  admin: { useAsTitle: 'name' },
  access: {
    read: () => true,
    create: ({ req }) => ['admin', 'editor'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'editor'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: ['primary', 'secondary', 'accent', 'neutral', 'semantic'],
    },
    { name: 'description', type: 'textarea' },
    {
      name: 'colors',
      type: 'array',
      required: true,
      minRows: 1,
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'hex', type: 'text', required: true },  // #RRGGBB format
        { name: 'rgb', type: 'text' },
        { name: 'usage', type: 'textarea' },
        { name: 'contrastColor', type: 'text' },  // For accessibility
      ],
    },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
  ],
}
```

## TypographySpecs

```typescript
// src/collections/TypographySpecs.ts
{
  slug: 'typography-specs',
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'category',
      type: 'select',
      options: ['heading', 'body', 'display', 'ui', 'caption'],
    },
    { name: 'fontFamily', type: 'text', required: true },
    { name: 'fontFile', type: 'upload', relationTo: 'media' },
    { name: 'googleFontUrl', type: 'text' },
    {
      name: 'weights',
      type: 'array',
      fields: [
        { name: 'weight', type: 'select', options: ['100'-'900'] },
      ],
    },
    {
      name: 'styles',
      type: 'group',
      fields: [
        { name: 'fontSize', type: 'text' },
        { name: 'lineHeight', type: 'text' },
        { name: 'letterSpacing', type: 'text' },
        { name: 'textTransform', type: 'select' },
      ],
    },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
  ],
}
```

## LogoSets

```typescript
// src/collections/LogoSets.ts
{
  slug: 'logo-sets',
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'variant',
      type: 'select',
      options: ['primary', 'secondary', 'icon', 'wordmark', 'horizontal', 'vertical', 'monochrome', 'reversed'],
    },
    {
      name: 'format',
      type: 'select',
      options: ['full-color', 'black', 'white', 'single-color'],
    },
    {
      name: 'files',
      type: 'group',
      fields: [
        { name: 'svg', type: 'upload', relationTo: 'media' },
        { name: 'png', type: 'upload', relationTo: 'media' },
        { name: 'jpg', type: 'upload', relationTo: 'media' },
        { name: 'eps', type: 'upload', relationTo: 'media' },
        { name: 'pdf', type: 'upload', relationTo: 'media' },
      ],
    },
    {
      name: 'dimensions',
      type: 'group',
      fields: [
        { name: 'minWidth', type: 'number' },
        { name: 'clearSpace', type: 'text' },
        { name: 'aspectRatio', type: 'text' },
      ],
    },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
  ],
}
```

## Templates

See `template-system.instructions.md` for detailed structure.

```typescript
// src/collections/Templates.ts (key fields)
{
  slug: 'templates',
  access: {
    read: ({ req }) => {
      if (req.user?.role === 'admin') return true
      if (req.user) {
        return {
          or: [
            { status: { equals: 'published' } },
            { createdBy: { equals: req.user.id } },
          ],
        }
      }
      return { status: { equals: 'published' } }
    },
    create: ({ req }) => ['admin', 'editor'].includes(req.user?.role || ''),
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'category', type: 'select', required: true },
    { name: 'format', type: 'group' },          // width, height, preset, dpi
    { name: 'canvasData', type: 'json' },       // Fabric.js JSON
    { name: 'editableElements', type: 'array' }, // See template-system.instructions.md
    { name: 'lockedElements', type: 'array' },
    { name: 'status', type: 'select' },         // draft, published, archived
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
    { name: 'createdBy', type: 'relationship', relationTo: 'users' },
  ],
}
```

## Guidelines

```typescript
// src/collections/Guidelines.ts
{
  slug: 'guidelines',
  access: {
    read: ({ req }) => {
      if (!req.user) return { visibility: { equals: 'public' } }
      if (['admin', 'editor'].includes(req.user.role || '')) return true
      return { visibility: { in: ['public', 'authenticated'] } }
    },
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true },
    {
      name: 'category',
      type: 'select',
      options: ['overview', 'logo', 'colors', 'typography', 'imagery', 'voice-tone', 'templates', 'resources', 'contact'],
    },
    {
      name: 'visibility',
      type: 'select',
      options: ['public', 'authenticated', 'internal'],
    },
    { name: 'content', type: 'richText', required: true },
    {
      name: 'sections',
      type: 'array',
      fields: [
        {
          name: 'sectionType',
          type: 'select',
          options: ['text', 'color-palette', 'typography', 'logo-gallery', 'downloads', 'do-dont'],
        },
        // Conditional relationship fields based on sectionType
        { name: 'colorPaletteRef', type: 'relationship', relationTo: 'color-palettes' },
        { name: 'typographyRef', type: 'relationship', relationTo: 'typography-specs' },
        { name: 'logoRef', type: 'relationship', relationTo: 'logo-sets' },
      ],
    },
  ],
}
```

## UserCreations

```typescript
// src/collections/UserCreations.ts
{
  slug: 'user-creations',
  access: {
    read: ({ req }) => {
      if (!req.user) return false
      if (req.user.role === 'admin') return true
      return { createdBy: { equals: req.user.id } }
    },
    // Same owner-scoped pattern for update/delete
  },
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
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'template', type: 'relationship', relationTo: 'templates', required: true },
    { name: 'canvasData', type: 'json', required: true },
    { name: 'thumbnail', type: 'upload', relationTo: 'media' },
    { name: 'status', type: 'select', options: ['draft', 'final', 'exported'] },
    {
      name: 'exports',
      type: 'array',
      fields: [
        { name: 'format', type: 'select', options: ['png', 'jpg', 'pdf', 'svg'] },
        { name: 'file', type: 'upload', relationTo: 'media' },
        { name: 'exportedAt', type: 'date' },
      ],
    },
    { name: 'createdBy', type: 'relationship', relationTo: 'users' },
  ],
}
```

## Media

```typescript
// src/collections/Media.ts
{
  slug: 'media',
  upload: {
    staticDir: 'media',
    mimeTypes: ['image/*', 'application/pdf', 'application/zip'],
    imageSizes: [
      { name: 'thumbnail', width: 300, height: 300 },
      { name: 'card', width: 600, height: 400 },
      { name: 'hero', width: 1920, height: 1080 },
    ],
  },
  fields: [
    { name: 'alt', type: 'text', required: true },
    { name: 'folder', type: 'text' },
    { name: 'tags', type: 'array', fields: [{ name: 'tag', type: 'text' }] },
    { name: 'visibility', type: 'select', options: ['public', 'authenticated', 'admin'] },
  ],
}
```

## Key Files

All collections in `src/collections/`:
- `Users.ts`, `Media.ts`, `Brands.ts`
- `ColorPalettes.ts`, `TypographySpecs.ts`, `LogoSets.ts`
- `Templates.ts`, `Guidelines.ts`, `UserCreations.ts`

Configuration: `src/payload.config.ts`

See `AGENTS.md#collections` for advanced collection patterns.
