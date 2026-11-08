# Collections

Payload CMS collections in the Brand Platform, their relationships, and access patterns.

## Collection Architecture

```
Brands (core identity)
├── ColorPalettes
├── TypographySpecs
├── LogoSets
├── LayoutSystems
├── ImageryGuidelines
├── IconographyGuidelines
├── Templates
├── DownloadableAssets
├── Moodboards
└── Guidelines

Templates
├── brand → Brands
├── thumbnail → Media
├── createdBy → Users
├── editableElements.constraints.allowedColors → ColorPalettes
└── editableElements.constraints.allowedFonts → TypographySpecs

UserCreations
├── template → Templates
├── thumbnail → Media
├── createdBy → Users
└── exports[].file → Media
```

## Collection Summary

| Collection | Slug | Purpose | Public Read | Creator Write |
|------------|------|---------|-------------|---------------|
| Users | `users` | Authentication, profiles | No | Self only |
| Media | `media` | File uploads | Inherits brand `accessLevel` | Creator+ |
| Brands | `brands` | Brand identities | accessLevel-based | Admin only |
| ColorPalettes | `color-palettes` | Brand color schemes | Brand-scoped + `isPrivate` | Creator+ |
| TypographySpecs | `typography-specs` | Font configurations | Brand-scoped + `isPrivate` | Creator+ |
| LogoSets | `logo-sets` | Logo variations | Brand-scoped + `isPrivate` | Admin |
| LayoutSystems | `layout-systems` | Grid/spacing rules | Brand-scoped | Creator+ |
| ImageryGuidelines | `imagery-guidelines` | Photo/illustration rules | Brand-scoped | Creator+ |
| IconographyGuidelines | `iconography-guidelines` | Icon usage rules | Brand-scoped | Creator+ |
| Templates | `templates` | Marketing templates | Published + brand-scoped | Creator+ |
| DownloadableAssets | `downloadable-assets` | Design files | Brand-scoped + `isPrivate` | Creator+ |
| Guidelines | `guidelines` | Brand documentation | `visibility` field (public/authenticated/internal) | Creator+ |
| UserCreations | `user-creations` | User-generated content | Owner only | Owner |
| SsoAuditLog | `sso-audit-log` | Emergency login audit | Admin only | None (programmatic) |
| ComponentLibraries | `component-libraries` | Reusable brand components | Brand-scoped | Creator+ |
| Invitations | `invitations` | Team member invitations | Admin only | Admin |
| ActivityLog | `activity-log` | Audit trail | Admin only | None (programmatic) |
| Moodboards | `moodboards` | Curated visual reference boards | Brand-scoped | Creator+ |

## Core Collections

### Users

Authentication-enabled collection with role-based access control.

```typescript
{
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['name', 'email', 'role', 'createdAt'],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'viewer',
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Creator', value: 'creator' },
        { label: 'Viewer', value: 'viewer' },
      ],
      saveToJWT: true,
      access: {
        update: ({ req }) => req.user?.role === 'admin',
      },
    },
    {
      name: 'avatar',
      type: 'upload',
      relationTo: 'media',
    },
  ],
}
```

**Roles:**
- **admin**: Full platform access, user management
- **creator**: Create/edit templates, brands (limited)
- **viewer**: Read-only, create user creations

### Media

File upload collection. There is **no per-item visibility field** — visibility is derived from the associated brand's `accessLevel`. Filenames are UUID-based (generated at upload time) to prevent enumeration.

File downloads go through `/api/media/file/[...filename]` (custom route that intercepts Payload's default endpoint), which enforces `mediaRead` before streaming the file from disk. Payload's native file endpoint has no access control by default — the custom route is required.

Access is enforced by `mediaRead` in `src/lib/access/brand-access.ts`:

| User | Can read |
|---|---|
| Admin | All media |
| Authenticated | Media from accessible brands + unbranded media |
| Anonymous | Only media explicitly from `public` or `unlisted` brands — unbranded files require auth |

```typescript
{
  slug: 'media',
  access: {
    read: mediaRead, // src/lib/access/brand-access.ts
  },
  fields: [
    { name: 'alt', type: 'text' },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      // Visibility is inherited from this relationship
    },
  ],
}
```

## Brand Collections

### Brands

Core brand identity container. Uses `accessLevel` for brand-level visibility, `members` for private brand access, and `pageVisibility` for fine-grained control over individual portal sections.

**Sidebar fields:**
- `accessLevel` — controls who can access the brand at all (admin-only to change)
- `pageVisibility` — per-section anonymous visibility toggles (admin/creator to change)
- `members` — users with access to private brands and write access to the brand's content (admin-only to change; non-admin brand creators are added automatically)

**`accessLevel` values:**
- `public` — listed and accessible to everyone including anonymous
- `unlisted` — not listed, but accessible via direct URL to everyone
- `private` — only accessible to `members` (any role) and admins; sub-admins who aren't members get 404

**`pageVisibility` group** (all default `false`; only relevant for public/unlisted brands):

| Field | What it hides from anonymous visitors |
|---|---|
| `identityPrivate` | `/brand/[slug]/identity` page → redirects to `/login` |
| `voicePrivate` | `/brand/[slug]/voice` page → redirects to `/login` |
| `accessibilityPrivate` | `/brand/[slug]/accessibility` page → redirects to `/login` |
| `governancePrivate` | Governance section + nav card on hub page |

```typescript
{
  slug: 'brands',
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'slug', type: 'text', unique: true, index: true },
    {
      name: 'accessLevel',
      type: 'select',
      defaultValue: 'public',
      options: ['public', 'unlisted', 'private'],
      admin: { position: 'sidebar' },
      access: { update: ({ req }) => req.user?.role === 'admin' },
    },
    {
      name: 'pageVisibility',
      type: 'group',
      admin: { position: 'sidebar' },
      fields: [
        { name: 'identityPrivate', type: 'checkbox', defaultValue: false },
        { name: 'voicePrivate', type: 'checkbox', defaultValue: false },
        { name: 'accessibilityPrivate', type: 'checkbox', defaultValue: false },
        { name: 'governancePrivate', type: 'checkbox', defaultValue: false },
      ],
    },
    {
      name: 'members',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      admin: { position: 'sidebar' },
    },
    // tabs: identity, voice (Kommunikation), accessibility (Barrierefreiheit), governance
  ],
  access: {
    read: async ({ req }) => {
      if (!req.user) return { accessLevel: { equals: 'public' } }
      if (req.user.role === 'admin') return true
      // public + unlisted + private brands where user is a member
      return { or: [
        { accessLevel: { in: ['public', 'unlisted'] } },
        { id: { in: memberBrandIds } },
      ] }
    },
  },
}
```

### ColorPalettes

Brand color schemes. Uses `assetScopedRead` for access control, which enforces the `isPrivate` flag.

**`isPrivate` field** (sidebar checkbox, default `false`, admin/creator only):
- When `true`: hidden from anonymous visitors and `viewer`-role users, even on public brands
- When `false`: visible to anyone who can access the brand

```typescript
{
  slug: 'color-palettes',
  access: { read: assetScopedRead }, // src/lib/access/brand-access.ts
  fields: [
    { name: 'brand', type: 'relationship', relationTo: 'brands', required: true },
    { name: 'name', type: 'text', required: true },
    { name: 'type', type: 'select', options: ['primary', 'secondary', 'accent', 'neutral', 'semantic'] },
    {
      name: 'isPrivate',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
      access: { update: ({ req }) => ['admin', 'creator'].includes(req.user?.role) },
    },
    {
      name: 'colors',
      type: 'array',
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'hex', type: 'text', required: true },
        { name: 'rgb', type: 'text' },
        { name: 'cmyk', type: 'text' },
        { name: 'colorRatio', type: 'number' },
      ],
    },
  ],
}
```

### TypographySpecs

Font configurations and usage rules. Uses `assetScopedRead`; supports `isPrivate` flag (same behavior as ColorPalettes).

```typescript
{
  slug: 'typography-specs',
  access: { read: assetScopedRead },
  fields: [
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      required: true,
    },
    { name: 'name', type: 'text', required: true },
    {
      name: 'category',
      type: 'select',
      required: true,
      // h1 -> heading; h2-h3 -> subheading (falls back to body); h4-h6 use the system font
      options: ['heading', 'subheading', 'body', 'display', 'ui', 'caption'],
    },
    {
      name: 'isPrivate',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
      access: { update: ({ req }) => ['admin', 'creator'].includes(req.user?.role) },
    },
    {
      name: 'fontFamily',
      type: 'text',
      required: true,
    },
    {
      name: 'variants',
      type: 'array',
      fields: [
        { name: 'weight', type: 'number' },
        { name: 'style', type: 'select', options: ['normal', 'italic'] },
        {
          name: 'fontFile',
          type: 'upload',
          relationTo: 'media',
        },
      ],
    },
    {
      name: 'typescale',
      type: 'array',
      fields: [
        { name: 'level', type: 'text' }, // h1, h2, body, etc.
        { name: 'size', type: 'number' },
        { name: 'lineHeight', type: 'number' },
        { name: 'letterSpacing', type: 'number' },
      ],
    },
    {
      name: 'fallbackFonts',
      type: 'array',
      fields: [
        { name: 'fontFamily', type: 'text' },
      ],
    },
  ],
}
```

### LogoSets

Logo variations for different contexts. Uses `assetScopedRead`; supports `isPrivate` flag (same behavior as ColorPalettes).

```typescript
{
  slug: 'logo-sets',
  access: { read: assetScopedRead },
  fields: [
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      required: true,
    },
    { name: 'name', type: 'text', required: true },
    {
      name: 'isPrivate',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
      access: { update: ({ req }) => ['admin', 'creator'].includes(req.user?.role) },
    },
    {
      name: 'variants',
      type: 'array',
      fields: [
        { name: 'name', type: 'text' }, // primary, stacked, icon, wordmark
        { name: 'description', type: 'textarea' },
        {
          name: 'file',
          type: 'upload',
          relationTo: 'media',
          required: true,
        },
        {
          name: 'format',
          type: 'select',
          options: ['svg', 'png', 'jpg', 'pdf'],
        },
        {
          name: 'usage',
          type: 'textarea', // When to use this variant
        },
        {
          name: 'clearSpace',
          type: 'number', // Minimum space around logo
        },
      ],
    },
  ],
}
```

## Guidelines Collections

### Guidelines

Comprehensive brand documentation.

```typescript
{
  slug: 'guidelines',
  admin: {
    useAsTitle: 'title',
  },
  fields: [
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      required: true,
    },
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', unique: true },
    {
      name: 'visibility',
      type: 'select',
      defaultValue: 'internal',
      options: ['public', 'internal', 'private'],
    },
    {
      name: 'sections',
      type: 'array',
      fields: [
        { name: 'heading', type: 'text' },
        { name: 'content', type: 'richText' },
        {
          name: 'colorPaletteRef',
          type: 'relationship',
          relationTo: 'color-palettes',
        },
        {
          name: 'typographyRef',
          type: 'relationship',
          relationTo: 'typography-specs',
        },
        {
          name: 'logoRef',
          type: 'relationship',
          relationTo: 'logo-sets',
        },
        {
          name: 'examples',
          type: 'array',
          fields: [
            {
              name: 'image',
              type: 'upload',
              relationTo: 'media',
            },
            { name: 'caption', type: 'text' },
            {
              name: 'type',
              type: 'select',
              options: ['do', 'dont', 'example'],
            },
          ],
        },
      ],
    },
  ],
  access: {
    read: ({ req }) => {
      if (!req.user) {
        return { visibility: { equals: 'public' } }
      }
      if (req.user.role === 'admin') return true
      return {
        or: [
          { visibility: { equals: 'public' } },
          { visibility: { equals: 'internal' } },
        ],
      }
    },
  },
}
```

## Template Collections

### Templates

Marketing material templates with brand enforcement. Uses status field (draft/published/archived) and brand-scoped access. Includes auto-generate preview and orphaned thumbnail cleanup hooks.

```typescript
{
  slug: 'templates',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'brand', 'category', 'status', 'createdAt'],
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'textarea' },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      required: true,
    },
    {
      name: 'thumbnail',
      type: 'upload',
      relationTo: 'media',
      admin: {
        condition: (data) => data?.autoGeneratePreview === false,
      },
    },
    {
      name: 'autoGeneratePreview',
      type: 'checkbox',
      defaultValue: true,
    },
    {
      name: 'regeneratePreview',
      type: 'ui',
      admin: {
        components: {
          Field: '/components/admin/RegeneratePreviewButton#RegeneratePreviewButton',
        },
        condition: (data) => data?.autoGeneratePreview !== false,
      },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      options: ['social-media', 'print', 'presentation', 'email', 'web-banner', 'document', 'signage', 'other'],
    },
    {
      name: 'subcategory',
      type: 'text',
      admin: { description: 'e.g., "Instagram Post", "LinkedIn Banner"' },
    },
    {
      name: 'tags',
      type: 'array',
      fields: [{ name: 'tag', type: 'text' }],
    },
    {
      name: 'thumbnail',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'format',
      type: 'group',
      fields: [
        { name: 'width', type: 'number', required: true },
        { name: 'height', type: 'number', required: true },
        { name: 'preset', type: 'text' },
        { name: 'dpi', type: 'number', defaultValue: 72 },
      ],
    },
    {
      name: 'canvasData',
      type: 'json',
      required: true,
    },
    {
      name: 'editableElements',
      type: 'array',
      fields: [
        { name: 'elementId', type: 'text', required: true },
        {
          name: 'elementType',
          type: 'select',
          options: ['text', 'image', 'shape', 'group'],
        },
        { name: 'label', type: 'text' },
        {
          name: 'permissions',
          type: 'group',
          fields: [
            { name: 'canEditContent', type: 'checkbox', defaultValue: true },
            { name: 'canMove', type: 'checkbox', defaultValue: true },
            { name: 'canResize', type: 'checkbox', defaultValue: true },
            { name: 'canRotate', type: 'checkbox', defaultValue: true },
            { name: 'canChangeColor', type: 'checkbox', defaultValue: false },
            { name: 'canChangeFont', type: 'checkbox', defaultValue: false },
          ],
        },
        {
          name: 'constraints',
          type: 'group',
          fields: [
            {
              name: 'allowedColors',
              type: 'relationship',
              relationTo: 'color-palettes',
              hasMany: true,
            },
            {
              name: 'allowedFonts',
              type: 'relationship',
              relationTo: 'typography-specs',
              hasMany: true,
            },
            { name: 'maxCharacters', type: 'number' },
            { name: 'minFontSize', type: 'number' },
            { name: 'maxFontSize', type: 'number' },
            { name: 'aspectRatioLocked', type: 'checkbox' },
          ],
        },
      ],
    },
    {
      name: 'lockedElements',
      type: 'array',
      fields: [
        { name: 'elementId', type: 'text', required: true },
        { name: 'reason', type: 'text' },
      ],
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Published', value: 'published' },
        { label: 'Archived', value: 'archived' },
      ],
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      admin: { readOnly: true },
    },
  ],
  access: {
    read: async ({ req }) => {
      // Brand-scoped: uses brandScopedRead for brand visibility
      if (!req.user) return { status: { equals: 'published' } }
      if (req.user.role === 'admin') return true
      return {
        or: [
          { status: { equals: 'published' } },
          { createdBy: { equals: req.user.id } },
        ],
      }
    },
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  hooks: {
    beforeChange: [
      ({ data, req, operation }) => {
        if (operation === 'create') data.createdBy = req.user.id
        return data
      },
    ],
    afterChange: [
      // Orphaned thumbnail cleanup when thumbnail changes
      async ({ doc, previousDoc, req }) => {
        // Deletes old thumbnail media when replaced
      },
    ],
    beforeDelete: [
      // Cleans up thumbnail media on template deletion
      async ({ req, id }) => { /* cleanupOrphanedThumbnail */ },
    ],
  },
}
```

### UserCreations

User-generated content from templates.

```typescript
{
  slug: 'user-creations',
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'template',
      type: 'relationship',
      relationTo: 'templates',
      required: true,
    },
    {
      name: 'canvasData',
      type: 'json',
      required: true,
    },
    {
      name: 'thumbnail',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'exports',
      type: 'array',
      fields: [
        {
          name: 'format',
          type: 'select',
          options: ['png', 'jpg', 'pdf', 'svg'],
        },
        {
          name: 'file',
          type: 'upload',
          relationTo: 'media',
        },
        { name: 'createdAt', type: 'date' },
      ],
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      required: true,
    },
  ],
  access: {
    read: ({ req }) => {
      if (!req.user) return false
      if (req.user.role === 'admin') return true
      return { createdBy: { equals: req.user.id } }
    },
    create: ({ req }) => Boolean(req.user),
    update: ({ req, id }) => {
      if (!req.user) return false
      if (req.user.role === 'admin') return true
      return { createdBy: { equals: req.user.id } }
    },
  },
}
```

### DownloadableAssets

Design files for download. 16 format types including Adobe suite, Microsoft Office, Google suite, Figma, Canva, Sketch, HTML, PNG, SVG, ZIP. Uses `assetScopedRead`; supports `isPrivate` flag (same behavior as ColorPalettes).

```typescript
{
  slug: 'downloadable-assets',
  access: { read: assetScopedRead },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'richText' },
    {
      name: 'brand',
      type: 'relationship',
      relationTo: 'brands',
      required: true,
    },
    {
      name: 'isPrivate',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
      access: { update: ({ req }) => ['admin', 'creator'].includes(req.user?.role) },
    },
    {
      name: 'category',
      type: 'select',
      options: [
        'template', 'icon-pack', 'font-files', 'logo-package',
        'mockup', 'presentation', 'document', 'social-media',
        'guidelines', 'other',
      ],
    },
    {
      name: 'previewImage',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'files',
      type: 'array',
      fields: [
        { name: 'file', type: 'upload', relationTo: 'media', required: true },
        {
          name: 'format',
          type: 'select',
          required: true,
          options: [
            'indesign', 'illustrator', 'photoshop', 'pdf',
            'word', 'powerpoint', 'excel',
            'google-docs', 'google-slides',
            'figma', 'canva', 'sketch',
            'html', 'png', 'svg', 'zip',
          ],
        },
        { name: 'description', type: 'text' },
        {
          name: 'fileMetadata',
          type: 'group',
          fields: [
            { name: 'softwareVersion', type: 'text' },
            { name: 'fontsUsed', type: 'array', fields: [
              { name: 'fontName', type: 'text' },
              { name: 'included', type: 'checkbox' },
            ]},
            { name: 'colorProfile', type: 'select', options: ['srgb', 'cmyk', 'p3', 'other'] },
            { name: 'dimensions', type: 'text' },
          ],
        },
      ],
    },
    {
      name: 'license',
      type: 'group',
      fields: [
        { name: 'type', type: 'select', options: ['free', 'internal', 'licensed'] },
        { name: 'terms', type: 'textarea' },
      ],
    },
    {
      name: 'specifications',
      type: 'group',
      fields: [
        { name: 'outputType', type: 'select', options: ['print', 'digital', 'both'] },
        { name: 'targetAudience', type: 'text' },
        { name: 'versionNotes', type: 'textarea' },
      ],
    },
  ],
}
```

### IconographyGuidelines

Icon style specifications and usage rules.

```typescript
{
  slug: 'iconography-guidelines',
  admin: { useAsTitle: 'name', group: 'Assets' },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'style',
      type: 'select',
      options: ['outline', 'filled', 'duotone', 'mixed'],
    },
    { name: 'description', type: 'richText' },
    {
      name: 'specifications',
      type: 'group',
      fields: [
        { name: 'strokeWidth', type: 'number' },
        { name: 'cornerRadius', type: 'number' },
        { name: 'gridSize', type: 'number' },
        { name: 'padding', type: 'number' },
        { name: 'opticalAlignment', type: 'richText' },
      ],
    },
    {
      name: 'sizingScale',
      type: 'array',
      fields: [
        { name: 'name', type: 'text' },
        { name: 'size', type: 'number' },
      ],
    },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
  ],
}
```

### ImageryGuidelines

Photography, illustration, and visual content direction.

```typescript
{
  slug: 'imagery-guidelines',
  admin: { useAsTitle: 'name', group: 'Assets' },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'overview', type: 'richText' },
    {
      name: 'photographyDirection',
      type: 'group',
      fields: [
        { name: 'style', type: 'richText' },
        { name: 'lighting', type: 'richText' },
        { name: 'colorGrading', type: 'richText' },
        { name: 'composition', type: 'richText' },
        { name: 'subjectGuidelines', type: 'richText' },
      ],
    },
    {
      name: 'diversityGuidelines',
      type: 'group',
      fields: [{ name: 'principles', type: 'richText' }],
    },
    // Plus illustration, video, and graphics sections
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
  ],
}
```

### LayoutSystems

Medium-neutral grids (screen, print, social, ...) rendered as SVG by `GridVisualizer`; the admin edit view shows a live preview.

```typescript
{
  slug: 'layout-systems',
  admin: { useAsTitle: 'name', group: 'Assets' },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'richText' },
    {
      name: 'grids', // one or more grids
      type: 'array',
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'medium', type: 'select' }, // screen | print | social | presentation | signage | packaging | other
        { name: 'width', type: 'number', required: true },
        { name: 'height', type: 'number', required: true },
        { name: 'unit', type: 'select' }, // px | mm | pt | in (one unit per grid)
        { name: 'columns', type: 'group' }, // count, gutter, ratio ("2 1 1")
        { name: 'rows', type: 'group' }, // count, gutter
        { name: 'margins', type: 'group' }, // top/right/bottom/left
        { name: 'bleed', type: 'group' }, // per side, print-like media only
        { name: 'safeZone', type: 'group' }, // per side
        { name: 'baseline', type: 'group' }, // increment, offset
        { name: 'maxContentWidth', type: 'number' }, // screen only
        { name: 'breakpoints', type: 'array' }, // screen only, values in px
        { name: 'zones', type: 'array' }, // named areas by column/row span
      ],
    },
    { name: 'spacingScale', type: 'array' }, // name, value (number), unit (px | mm | pt | rem)
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
  ],
}
```

### SsoAuditLog

Read-only audit trail for WordPress SSO emergency logins. Entries auto-purge after 90 days.

```typescript
{
  slug: 'sso-audit-log',
  admin: { group: 'System' },
  access: {
    read: ({ req }) => req.user?.role === 'admin',
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'email', type: 'text', required: true, index: true },
    { name: 'method', type: 'select', options: ['emergency_token', 'backup_code'] },
    { name: 'success', type: 'checkbox' },
    { name: 'ipAddress', type: 'text' },
    { name: 'userAgent', type: 'text' },
    { name: 'failureReason', type: 'text' },
    { name: 'wordpressTimestamp', type: 'number' },
    { name: 'alertsSent', type: 'checkbox' },
  ],
}
```

### Invitations

Manages team member invitations. When created, a unique 64-character hex token is generated and sent via email. Tokens expire after 7 days.

```typescript
{
  slug: 'invitations',
  admin: { group: 'System' },
  access: {
    read:   ({ req }) => req.user?.role === 'admin',
    create: ({ req }) => req.user?.role === 'admin',
    update: ({ req }) => req.user?.role === 'admin',
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'email',       type: 'email',    required: true, index: true },
    {
      name: 'role',
      type: 'select',
      options: ['creator', 'viewer'],
      defaultValue: 'viewer',
    },
    { name: 'brand',       type: 'relationship', relationTo: 'brands' },
    { name: 'token',       type: 'text', unique: true, index: true },  // 64-char hex
    {
      name: 'status',
      type: 'select',
      options: ['pending', 'accepted', 'revoked', 'expired'],
      defaultValue: 'pending',
      index: true,
    },
    { name: 'expiresAt',   type: 'date' },   // now + 7 days on create
    { name: 'invitedBy',   type: 'relationship', relationTo: 'users' },
    { name: 'acceptedAt',  type: 'date' },
  ],
}
```

**Status lifecycle:** `pending` → `accepted` (on successful registration) | `revoked` (by admin) | `expired` (after 7 days)

Daily invitation limit is configurable via `INVITATION_DAILY_LIMIT` (default: 10 per admin user per day).

### ActivityLog

Platform-wide audit trail. Each significant write operation appends one entry. Entries auto-purge after `ACTIVITY_LOG_RETENTION_DAYS` days (default: 180). Cleanup runs probabilistically on read to avoid background jobs.

```typescript
{
  slug: 'activity-log',
  admin: { group: 'System' },
  access: {
    read:   ({ req }) => req.user?.role === 'admin',
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    {
      name: 'action',
      type: 'select',
      options: ['create', 'update', 'delete', 'login', 'logout', 'password_reset', 'invitation_sent'],
      index: true,
    },
    { name: 'collection',  type: 'text' },
    { name: 'documentId',  type: 'text' },
    { name: 'user',        type: 'relationship', relationTo: 'users' },
    { name: 'summary',     type: 'text' },
    { name: 'ipAddress',   type: 'text' },
  ],
}
```

Entries are written by Payload `afterChange` / `afterLogin` hooks across collections. Retention cleanup is probabilistic: on each read, there is a small chance expired entries are deleted (no dedicated cron job needed).

### Moodboards

Curated visual reference boards for brand inspiration. Max 50 items per board. Items are one of four types: `image`, `colorPalette`, `logo`, or `text`. Each item can specify a cell size (small 1×1, medium 2×1, large 2×2).

```typescript
{
  slug: 'moodboards',
  admin: { useAsTitle: 'name', group: 'Assets' },
  access: {
    read: brandScopedRead,
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'textarea' },
    { name: 'brand', type: 'relationship', relationTo: 'brands', required: true, index: true },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'draft',
      options: ['draft', 'published'],
    },
    {
      name: 'items',
      type: 'array',
      maxRows: 50,
      fields: [
        { name: 'itemType', type: 'select', options: ['image', 'colorPalette', 'logo', 'text'] },
        { name: 'media', type: 'relationship', relationTo: 'media' },              // image
        { name: 'colorPalette', type: 'relationship', relationTo: 'color-palettes' }, // colorPalette
        { name: 'colorId', type: 'text' },                                         // single color within palette
        { name: 'logo', type: 'relationship', relationTo: 'logo-sets' },           // logo
        { name: 'textContent', type: 'textarea' },                                 // text
        { name: 'textStyle', type: 'select', options: ['heading', 'quote', 'body'], defaultValue: 'body' },
        { name: 'caption', type: 'text' },
        { name: 'size', type: 'select', options: ['small', 'medium', 'large'], defaultValue: 'medium' },
      ],
    },
  ],
}
```

## Access Control Patterns

### Role-Based Access

```typescript
// Admin only
const adminOnly = ({ req }) => req.user?.role === 'admin'

// Creator or higher
const creatorOrHigher = ({ req }) => 
  ['admin', 'creator'].includes(req.user?.role)

// Authenticated
const authenticated = ({ req }) => Boolean(req.user)

// Owner or admin
const ownerOrAdmin = ({ req }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  return { createdBy: { equals: req.user.id } }
}

// Published or authenticated
const publishedOrAuth = ({ req }) => {
  if (req.user) return true
  return { _status: { equals: 'published' } }
}
```

### Field-Level Access

```typescript
{
  name: 'internalNotes',
  type: 'textarea',
  access: {
    read: ({ req }) => req.user?.role === 'admin',
    update: ({ req }) => req.user?.role === 'admin',
  }
}
```

## Query Examples

### Find Templates by Brand

```typescript
const templates = await payload.find({
  collection: 'templates',
  where: {
    brand: { equals: brandId },
    _status: { equals: 'published' },
  },
  depth: 2,
  limit: 10,
})
```

### Find User's Creations

```typescript
const creations = await payload.find({
  collection: 'user-creations',
  where: {
    createdBy: { equals: userId },
  },
  sort: '-createdAt',
  depth: 1,
})
```

### Complex Query with Relationships

```typescript
const templates = await payload.find({
  collection: 'templates',
  where: {
    and: [
      { _status: { equals: 'published' } },
      { 'brand.slug': { equals: 'acme-corp' } },
      { category: { in: ['social', 'web'] } },
    ],
  },
  depth: 2,
  select: {
    name: true,
    description: true,
    thumbnail: true,
    brand: true,
  },
})
```

## Related Documentation

- [Template System](./template-system.md) - Template editing
- [API Reference](./api-reference.md) - REST/GraphQL endpoints
- [Authentication](./authentication.md) - User roles

## Content Visibility Model

Access to brand content is enforced in layers:

```mermaid
flowchart TD
    REQ["Request (anonymous)"]
    BRAND_AC{Brand accessLevel?}
    PRIVATE_BRAND["404 Not Found"]
    ITEM_PRIV{"isPrivate or\npageVisibility flag?"}
    REDIRECT["Redirect → /login"]
    VISIBLE["Content visible ✅"]

    REQ --> BRAND_AC
    BRAND_AC -->|private| PRIVATE_BRAND
    BRAND_AC -->|public / unlisted| ITEM_PRIV
    ITEM_PRIV -->|flag set| REDIRECT
    ITEM_PRIV -->|not set| VISIBLE
```

**Guidelines visibility** (restricted-vs-missing distinction):

```mermaid
flowchart TD
    GANON["Anonymous → /brand/brand-slug/guidelines/slug"]
    GQUERY["Query with overrideAccess:false"]
    GFOUND{Guideline returned?}
    GSHOW["Render guideline ✅"]
    GFALLBACK["Admin fallback query"]
    GEXISTS{"Slug exists in DB?"}
    G404["404 Not Found"]
    GLOGIN["Redirect → /login"]

    GANON --> GQUERY
    GQUERY --> GFOUND
    GFOUND -->|yes| GSHOW
    GFOUND -->|no| GFALLBACK
    GFALLBACK --> GEXISTS
    GEXISTS -->|yes, restricted| GLOGIN
    GEXISTS -->|no| G404
```

## Brand-Scoped Access Control

Brand collections (ColorPalettes, TypographySpecs, LogoSets, DownloadableAssets) use brand-scoped access control via `src/lib/access/brand-access.ts`:

```typescript
// Key exports:
getAccessibleBrandIds(req)              // Returns brand IDs the user can read (getAccessibleBrands adds slugs)
getMemberBrandIds(req)                  // Returns brand IDs listing the user in `members`
brandScopedRead                         // Access function: filters by accessible brands (only admin bypasses)
assetScopedRead                         // Same + blocks isPrivate items for non-internal users
mediaRead                               // Brand-scoped; inherits brand accessLevel (no per-item field)
brandScopedReadWithUnbranded           // Same as brandScopedRead + includes docs without a brand
brandScopedWriteAccess(opts)            // create/update/delete for creator+, limited to member brands
enforceBrandMembership                  // beforeChange hook: rejects assigning a non-member brand

// isPrivate logic — internal = creator, sub-admin or admin:
// viewer + anonymous → WHERE isPrivate != true
// creator / sub-admin / admin → no isPrivate filter

// Usage in collections:
access: {
  read: assetScopedRead,  // Filters by brand + respects isPrivate
  ...brandScopedWriteAccess(),
},
hooks: { beforeChange: [enforceBrandMembership] },
```

**Role/visibility matrix:**

| Role | Sees `isPrivate: true` items | Sees `pageVisibility`-gated pages |
|------|---|---|
| `admin` | ✅ | ✅ |
| `sub-admin` | ✅ | ✅ |
| `creator` | ✅ | ✅ |
| `viewer` | ❌ | ✅ (authenticated) |
| anonymous | ❌ | ❌ (→ `/login`) |

Brands use three access levels:
- **public**: Visible to everyone
- **unlisted**: Visible to authenticated users and anonymous via direct link
- **private**: Visible only to `members` array (any role) and admins; anonymous and non-member sub-admins get 404

Writes (update/delete of a brand and its content) require membership for every access level; only `admin` bypasses.
