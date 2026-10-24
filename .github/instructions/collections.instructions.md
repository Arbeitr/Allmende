# Collections

Related: `authentication.instructions.md`, `template-system.instructions.md`, `AGENTS.md#collections`

## After Schema Changes

Whenever you add, remove, or modify fields that affect the **database schema**, run:

```bash
pnpm migrate:check   # creates + validates a migration if needed, cleans up if not
```

Then commit `src/migrations/` (the new `.ts` file + updated `index.ts`) before deploying. The Payload admin will show blank list views and "Something went wrong" on create if the DB schema is out of sync.

**Requires a migration:**
- Adding/removing/renaming data fields (`text`, `number`, `relationship`, `array`, `blocks`, `upload`, `select`, `checkbox`, `date`, `json`, `richText`, `point`, `group`, `tabs`, `collapsible`)
- Adding a new option to a `select` field (PostgreSQL represents select fields as ENUMs — new option = `ALTER TYPE`)
- Changing a field's `type`
- Adding `index: true` or `unique: true`
- Adding/removing sub-fields inside `array` or `blocks`

**Does NOT require a migration:**
- `label`, `admin.*`, `access`, `hooks`, `validate`, `defaultValue`
- `virtual` and `ui` field types
- Changing `required` — Postgres doesn't enforce `NOT NULL` via Payload

## Collection Relationships

```
Brands (core identity)
├── ColorPalettes (brand → brands)
├── TypographySpecs (brand → brands)
├── LogoSets (brand → brands)
├── IconographyGuidelines (brand → brands)
├── ImageryGuidelines (brand → brands)
├── LayoutSystems (brand → brands)
├── Templates (brand → brands)
├── DownloadableAssets (brand → brands)
├── Moodboards (brand → brands)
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
└── templateFiles[].file → Media

UserCreations
├── template → Templates
├── thumbnail → Media
├── createdBy → Users
└── exports[].file → Media

Guidelines
├── featuredImage → Media
└── brand → Brands

ComponentLibraries
├── brand → Brands
└── thumbnail → Media

Moodboards
├── brand → Brands
├── items[].media → Media (optional, itemType=image)
├── items[].colorPalette → ColorPalettes (optional, itemType=colorPalette)
└── items[].logo → LogoSets (optional, itemType=logo)

SsoAuditLog (standalone - no relationships)
Invitations
├── brand → Brands (optional)
└── invitedBy → Users

ActivityLog
└── user → Users
```

## Collection Summary

| Collection | Slug | Purpose | Access Pattern |
|------------|------|---------|----------------|
| Users | `users` | Auth-enabled, roles (admin/creator/viewer) | Auth required |
| Media | `media` | Uploads (images, files) | Visibility-based |
| Brands | `brands` | Core brand identity | Access-level gated read (public/unlisted/private), admin write |
| ColorPalettes | `color-palettes` | Brand colors | Public read, creator+ write |
| TypographySpecs | `typography-specs` | Font configs | Public read, creator+ write |
| LogoSets | `logo-sets` | Logo variants | Public read, creator+ write |
| IconographyGuidelines | `iconography-guidelines` | Icon style specs | Public read, creator+ write |
| ImageryGuidelines | `imagery-guidelines` | Photography/illustration guidelines | Public read, creator+ write |
| LayoutSystems | `layout-systems` | Grid and layout specs | Public read, creator+ write |
| Templates | `templates` | Marketing templates | Published=public, draft=owner |
| DownloadableAssets | `downloadable-assets` | Downloadable files (InDesign, etc.) | Brand-scoped read, creator+ write |
| Guidelines | `guidelines` | Brand usage docs | Visibility-based |
| UserCreations | `user-creations` | User template instances | Owner-scoped |
| ComponentLibraries | `component-libraries` | Reusable brand template components | Brand-scoped read, creator+ write |
| SsoAuditLog | `sso-audit-log` | WordPress SSO emergency login audit | Admin read-only |
| Invitations | `invitations` | Brand/platform member invitations | Admin write, admin/own-invites read |
| ActivityLog | `activity-log` | Platform-wide audit trail | Admin read-only, system write |
| Moodboards | `moodboards` | Curated visual reference boards | Brand-scoped read, creator+ write |

## Users

```typescript
// src/collections/Users.ts
{
  slug: 'users',
  auth: {
    strategies: [{
      name: 'better-auth',
      authenticate: async ({ payload, headers }) => {
        // Validates better-auth session cookie and returns Payload user
        // Auto-creates Payload user if none exists (synced from better-auth)
      },
    }],
  },
  admin: { useAsTitle: 'email', defaultColumns: ['email', 'name', 'role', 'createdAt'] },
  hooks: {
    beforeChange: [/* Sync email changes to WordPress */],
    afterDelete: [/* Sync deletion to WordPress (skips if syncedFromBetterAuth context) */],
  },
  fields: [
    { name: 'name', type: 'text' },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'viewer',
      options: ['admin', 'creator', 'viewer'],
      access: { update: ({ req }) => req.user?.role === 'admin' },
    },
    { name: 'avatar', type: 'upload', relationTo: 'media' },
    { name: 'betterAuthId', type: 'text', admin: { readOnly: true }, index: true },
  ],
}
```

## Brands

```typescript
// src/collections/Brands.ts
{
  slug: 'brands',
  admin: { useAsTitle: 'name' },
  hooks: {
    beforeChange: [/* Auto-generate slug from name */],
  },
  access: {
    read: async ({ req }) => {
      // Admin: all brands
      // Creator: public + unlisted + private brands they're a member of
      // Viewer: public + unlisted only
      // Anonymous: public only
    },
    create: ({ req }) => req.user?.role === 'admin',
    update: ({ req }) => req.user?.role === 'admin',
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'slug', type: 'text', unique: true, index: true },  // Auto-generated
    {
      name: 'accessLevel',
      type: 'select',
      required: true,
      defaultValue: 'public',
      options: ['public', 'unlisted', 'private'],  // Controls brand visibility
    },
    { name: 'members', type: 'relationship', relationTo: 'users', hasMany: true },  // Users with access to private brands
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
    // Tabs:
    //   Identität: vision, selfUnderstanding, targetAudience, goals, brandPromise,
    //     positioningStatement, uniqueValueProposition, brandStory, brandEssence, taglines
    //   Kommunikation: tonalityMatrix, personality, voiceAttributes, languageGuidelines,
    //     internalCommunication, externalCommunication, terminologyGlossary, nameUsage, boilerplateCopy
    //   Barrierefreiheit: colorContrastNotes, fontAccessibility, altTextGuidelines, inclusiveImageryNotes
    //   Governance: brandContact (name, email, department), usageRights
  ],
}
```

## ColorPalettes

```typescript
// src/collections/ColorPalettes.ts
{
  slug: 'color-palettes',
  admin: { useAsTitle: 'name', group: 'Assets' },
  access: {
    read: () => true,
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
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
    { name: 'description', type: 'richText' },
    { name: 'colorRatioGuidelines', type: 'richText' },
    { name: 'colorOnPhotography', type: 'richText' },
    {
      name: 'colors',
      type: 'array',
      required: true,
      minRows: 1,
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'shade', type: 'select', options: ['100'-'900'] },
        { name: 'hex', type: 'text', required: true },  // Validated #RRGGBB
        { name: 'rgb', type: 'text' },
        { name: 'cmyk', type: 'text' },
        { name: 'pantone', type: 'text' },
        { name: 'colorRatio', type: 'number' },  // Usage percentage
        { name: 'usage', type: 'textarea' },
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
  admin: { useAsTitle: 'name', group: 'Assets' },
  access: {
    read: () => true,
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'category',
      type: 'select',
      options: ['heading', 'body', 'display', 'ui', 'caption'],
    },
    { name: 'fontFamily', type: 'text', required: true },
    { name: 'fallbackFonts', type: 'array', fields: [{ name: 'font', type: 'text' }] },
    { name: 'fontFile', type: 'upload', relationTo: 'media' },
    { name: 'googleFontUrl', type: 'text' },
    {
      name: 'weights',
      type: 'array',
      fields: [
        { name: 'weight', type: 'select', options: ['100'-'900'] },
        { name: 'fontFile', type: 'upload', relationTo: 'media' },  // Per-weight file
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
  admin: { useAsTitle: 'name', group: 'Assets' },
  access: {
    read: () => true,
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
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
      name: 'construction',
      type: 'group',
      fields: [/* Construction guidelines: minWidth, clearSpace, etc. */],
    },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
  ],
}
```

## IconographyGuidelines

```typescript
// src/collections/IconographyGuidelines.ts
{
  slug: 'iconography-guidelines',
  admin: { useAsTitle: 'name', group: 'Assets' },
  access: {
    read: () => true,
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'style', type: 'select', options: ['outline', 'filled', 'duotone', 'mixed'] },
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
      fields: [/* size name, dimensions */],
    },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
  ],
}
```

## ImageryGuidelines

```typescript
// src/collections/ImageryGuidelines.ts
{
  slug: 'imagery-guidelines',
  admin: { useAsTitle: 'name', group: 'Assets' },
  access: {
    read: () => true,
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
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
    { name: 'diversityGuidelines', type: 'group', fields: [/* principles */] },
    // Plus illustration, video, and graphics sections
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
  ],
}
```

## LayoutSystems

```typescript
// src/collections/LayoutSystems.ts
{
  slug: 'layout-systems',
  admin: { useAsTitle: 'name', group: 'Assets' },
  access: {
    read: () => true,
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'richText' },
    {
      name: 'grids', // one or more medium-neutral grids (screen, print, social, ...)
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
        { name: 'formatPresetPicker', type: 'ui' }, // fills width/height/unit/medium
        { name: 'preview', type: 'ui' }, // live SVG preview (GridPreviewField)
      ],
    },
    { name: 'spacingScale', type: 'array' }, // name, value (number), unit (px | mm | pt | rem)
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
  admin: {
    useAsTitle: 'name',
    components: {
      views: {
        edit: {
          builder: {
            Component: '/components/admin/TemplateBuilder#TemplateBuilder',
            path: '/builder',
            tab: { href: '/builder', label: 'Visual Builder' },
          },
        },
      },
    },
  },
  access: {
    read: async ({ req }) => {
      if (req.user?.role === 'admin') return true
      if (req.user) {
        // Brand-scoped: only templates in accessible brands
        return {
          or: [
            { status: { equals: 'published' } },
            { createdBy: { equals: req.user.id } },
          ],
        }
      }
      return false  // Unauthenticated: no access
    },
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  hooks: {
    beforeChange: [/* Sets createdBy = req.user.id on creation */],
    afterChange: [/* Cleans up orphaned thumbnail media when thumbnail changes */],
    beforeDelete: [/* Cleans up associated thumbnail media */],
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'textarea' },
    { name: 'thumbnail', type: 'upload', relationTo: 'media' },  // Conditional: shown if autoGeneratePreview === false
    { name: 'autoGeneratePreview', type: 'checkbox', defaultValue: true },
    { name: 'regeneratePreview', type: 'ui' },    // Custom admin button (RegeneratePreviewButton component)
    { name: 'category', type: 'select', required: true,
      options: ['social-media', 'print', 'presentation', 'email', 'web-banner', 'document', 'signage', 'other'] },
    { name: 'subcategory', type: 'text' },
    { name: 'tags', type: 'array', fields: [{ name: 'tag', type: 'text' }] },
    { name: 'format', type: 'group' },           // width, height, preset, dpi
    { name: 'canvasData', type: 'json' },         // Fabric.js JSON
    { name: 'editableElements', type: 'array' },  // See template-system.instructions.md
    { name: 'lockedElements', type: 'array' },
    { name: 'constraints', type: 'json' },        // Snapping/alignment rules
    { name: 'status', type: 'select', defaultValue: 'draft',
      options: ['draft', 'published', 'archived'] },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
    { name: 'createdBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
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
      if (['admin', 'creator'].includes(req.user.role || '')) return true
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
      defaultValue: 'authenticated',
      options: ['public', 'authenticated', 'internal'],
    },
    { name: 'excerpt', type: 'textarea' },
    { name: 'featuredImage', type: 'upload', relationTo: 'media' },
    { name: 'content', type: 'richText' },
    { name: 'order', type: 'number' },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
  ],
}
```

## DownloadableAssets

```typescript
// src/collections/DownloadableAssets.ts
{
  slug: 'downloadable-assets',
  admin: { useAsTitle: 'name', group: 'Assets' },
  access: {
    read: brandScopedRead,  // Uses brand-access.ts utility
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'type',
      type: 'select',
      options: ['business-card', 'letterhead', 'envelope', 'email-signature', 'presentation',
                'social-media', 'document', 'poster', 'flyer', 'banner', 'name-badge', 'other'],
    },
    { name: 'description', type: 'richText' },
    { name: 'previewImage', type: 'upload', relationTo: 'media' },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },
    {
      name: 'outputType',
      type: 'select',
      hasMany: true,
      options: ['print-professional', 'print-office', 'digital-screen', 'web', 'video'],
    },
    {
      name: 'templateFiles',
      type: 'array',
      fields: [
        { name: 'file', type: 'upload', relationTo: 'media', required: true },
        {
          name: 'format',
          type: 'select',
          required: true,
          options: ['indesign', 'illustrator', 'photoshop', 'pdf', 'word', 'powerpoint',
                    'excel', 'google-docs', 'google-slides', 'figma', 'canva', 'sketch',
                    'html', 'png', 'svg', 'zip'],
        },
        { name: 'description', type: 'text' },
        {
          name: 'fileMetadata',
          type: 'group',
          fields: [
            { name: 'softwareVersion', type: 'text' },
            {
              name: 'fontsUsed',
              type: 'array',
              fields: [
                { name: 'fontName', type: 'text', required: true },
                { name: 'fontSource', type: 'select', options: ['embedded', 'google', 'adobe', 'system', 'custom'] },
                { name: 'downloadUrl', type: 'text' },  // Conditional: shown when source is custom/adobe
              ],
            },
            { name: 'linkedAssets', type: 'select', options: ['embedded', 'linked-included', 'linked-separate'] },
          ],
        },
      ],
    },
    {
      name: 'specifications',
      type: 'group',
      fields: [
        { name: 'dimensions', type: 'group', fields: [
          { name: 'width', type: 'number' },
          { name: 'height', type: 'number' },
          { name: 'unit', type: 'select', options: ['mm', 'cm', 'px', 'in'] },
        ]},
        { name: 'bleed', type: 'text' },
        { name: 'safeZone', type: 'text' },
        { name: 'colorMode', type: 'select', options: ['cmyk', 'rgb', 'both'] },
        { name: 'resolution', type: 'text' },
      ],
    },
    {
      name: 'license',
      type: 'group',
      fields: [
        { name: 'usageScope', type: 'select', defaultValue: 'internal-only',
          options: ['internal-only', 'partners', 'public', 'restricted'] },
        { name: 'approvalRequired', type: 'checkbox' },
        { name: 'approver', type: 'relationship', relationTo: 'users' },
        { name: 'restrictions', type: 'text' },
        { name: 'legalNotes', type: 'richText' },
      ],
    },
    {
      name: 'versioning',
      type: 'group',
      fields: [
        { name: 'version', type: 'text' },
        { name: 'lastUpdated', type: 'date' },
        { name: 'changelog', type: 'textarea' },
        { name: 'relatedAssets', type: 'relationship', relationTo: 'downloadable-assets', hasMany: true },
      ],
    },
    { name: 'usageGuidelines', type: 'richText' },
  ],
}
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
    afterChange: [/* Cleans up orphaned thumbnail media when thumbnail changes */],
    beforeDelete: [/* Cleans up associated thumbnail media */],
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
  admin: { group: 'Assets' },
  upload: {
    staticDir: 'media',
    mimeTypes: ['image/*', 'application/pdf', 'application/zip'],
    imageSizes: [
      { name: 'thumbnail', width: 300, height: 300 },
    ],
  },
  access: {
    read: ({ req }) => {
      if (!req.user) return { visibility: { equals: 'public' } }
      if (['admin'].includes(req.user.role || '')) return true
      return { visibility: { in: ['public', 'authenticated'] } }
    },
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'alt', type: 'text', required: true },
    { name: 'folder', type: 'text' },
    { name: 'tags', type: 'array', fields: [{ name: 'tag', type: 'text' }] },
    {
      name: 'visibility',
      type: 'select',
      defaultValue: 'authenticated',
      options: ['public', 'authenticated', 'admin'],
    },
    { name: 'description', type: 'textarea' },
  ],
}
```

## ComponentLibraries

```typescript
// src/collections/ComponentLibraries.ts
{
  slug: 'component-libraries',
  admin: { useAsTitle: 'name', description: 'Reusable brand components for template building' },
  access: {
    read: brandScopedRead,  // Uses brand-access.ts utility (see below)
    create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'brand', type: 'relationship', relationTo: 'brands', required: true },
    {
      name: 'category',
      type: 'select',
      required: true,
      options: ['header', 'footer', 'card', 'button', 'social', 'custom'],
      defaultValue: 'custom',
    },
    { name: 'description', type: 'textarea' },
    { name: 'canvasData', type: 'json', required: true },  // Fabric.js Group serialization
    {
      name: 'overridableFields',
      type: 'array',
      fields: [
        { name: 'objectId', type: 'text', required: true },
        { name: 'allowedProperties', type: 'select', hasMany: true,
          options: ['text', 'fill', 'fontFamily', 'fontSize', 'src'] },
      ],
    },
    { name: 'thumbnail', type: 'upload', relationTo: 'media' },
  ],
}
```

- **Purpose**: Stores reusable brand-scoped Fabric.js component groups for the template builder
- **Access**: Brand-scoped read; creators/admins can create/update; admins can delete
- **canvasData**: Serialized Fabric.js Group (children array with type, position, style properties)
- **overridableFields**: Defines which child object properties users can customize per component
- **category**: Categorizes components in the ComponentsPanel (header, footer, card, button, social, custom)

## Brand-Scoped Access Control

Several collections use a shared access control utility from `src/lib/access/brand-access.ts`:

```typescript
// src/lib/access/brand-access.ts

// Returns brand IDs the current user can access (cached per request in req.context)
getAccessibleBrandIds(req: PayloadRequest): Promise<number[]>

// Access control: items whose brand is in accessible brands list
brandScopedRead: Access
// Admin → all items
// Others → { brand: { in: brandIds } }

// Variant that also allows items with no brand set
brandScopedReadWithUnbranded: Access
// Admin → all items
// Others → { or: [{ brand: { exists: false } }, { brand: { in: brandIds } }] }
```

Used by: `DownloadableAssets`, `ComponentLibraries`, `ColorPalettes`, `TypographySpecs`, `LogoSets`, `IconographyGuidelines`, `ImageryGuidelines`, `LayoutSystems`

## SsoAuditLog

```typescript
// src/collections/SsoAuditLog.ts
{
  slug: 'sso-audit-log',
  admin: { group: 'System' },
  access: {
    read: ({ req }) => req.user?.role === 'admin',
    create: () => false,  // Created programmatically only
    update: () => false,  // Read-only
    delete: () => false,  // Read-only
  },
  hooks: {
    afterChange: [
      // Auto-purge entries older than 90 days on each new insert
      // Non-critical: errors are logged but don't fail the insert
    ],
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

## Invitations

```typescript
// src/collections/Invitations.ts
{
  slug: 'invitations',
  admin: { group: 'System', useAsTitle: 'email' },
  access: {
    read: ({ req }) => {
      if (!req.user) return false
      if (req.user.role === 'admin') return true
      return { invitedBy: { equals: req.user.id } }  // Creators see their own invites
    },
    create: ({ req }) => req.user?.role === 'admin',
    update: ({ req }) => req.user?.role === 'admin',
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    { name: 'email', type: 'email', required: true },   // Invitee email address
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'viewer',
      options: ['creator', 'viewer'],
    },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },  // Optional brand access
    {
      name: 'token',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { readOnly: true },  // 64-char hex (crypto.randomBytes(32))
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: ['pending', 'accepted', 'revoked', 'expired'],
    },
    { name: 'expiresAt', type: 'date', required: true, admin: { readOnly: true } },  // 7 days from creation
    { name: 'invitedBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    { name: 'acceptedAt', type: 'date', admin: { readOnly: true } },  // Set on acceptance
  ],
}
```

**Status lifecycle:** `pending` → `accepted` (via `/api/invitations/accept`) | `revoked` (via `/api/invitations/[id]/revoke`) | `expired` (7-day expiry, validated on token check)

**Daily limit**: Configurable via `INVITATION_DAILY_LIMIT` env var (default: 10 per user per day), enforced by `checkInvitationRateLimit()` in `src/lib/quotas.ts`.

## ActivityLog

```typescript
// src/collections/ActivityLog.ts
// Added in migration: 20260420_add_invitations_activitylog_quotas
{
  slug: 'activity-log',
  admin: { group: 'System' },
  access: {
    read: ({ req }) => req.user?.role === 'admin',
    create: () => false,  // Written only via Payload hooks — never directly
    update: () => false,
    delete: ({ req }) => req.user?.role === 'admin',
  },
  fields: [
    {
      name: 'action',
      type: 'select',
      options: ['create', 'update', 'delete', 'publish', 'login',
                'invitation_sent', 'invitation_accepted'],
    },
    { name: 'collection', type: 'text', index: true },  // Collection slug acted upon
    { name: 'documentId', type: 'text', index: true },  // ID of affected document
    { name: 'user', type: 'relationship', relationTo: 'users', index: true },
    { name: 'summary', type: 'text' },                  // Human-readable description
    { name: 'ipAddress', type: 'text' },
  ],
}
```

**Retention**: Configurable via `ACTIVITY_LOG_RETENTION_DAYS` (default: 180 days). Uses 2% probabilistic cleanup on insert to avoid concurrent DELETE races.

## Key Files

All 17 collections in `src/collections/`:
- `Users.ts`, `Media.ts`, `Brands.ts`
- `ColorPalettes.ts`, `TypographySpecs.ts`, `LogoSets.ts`
- `IconographyGuidelines.ts`, `ImageryGuidelines.ts`, `LayoutSystems.ts`
- `Templates.ts`, `DownloadableAssets.ts`, `Guidelines.ts`
- `UserCreations.ts`, `ComponentLibraries.ts`, `SsoAuditLog.ts`
- `Invitations.ts`, `ActivityLog.ts`

Configuration: `src/payload.config.ts`

See `AGENTS.md#collections` for advanced collection patterns.
