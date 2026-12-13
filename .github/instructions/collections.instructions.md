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
| Users | `users` | Auth-enabled, roles (see below) | Super-admin only (CRUD); `access.admin` = sub-admin+ |
| Media | `media` | Uploads (images, files) | `mediaRead` (inherits brand visibility) |
| Brands | `brands` | Core brand identity | Access-level gated read (public/unlisted/private), sub-admin+ create/update |
| ColorPalettes | `color-palettes` | Brand colors | `assetScopedRead`, standard write |
| TypographySpecs | `typography-specs` | Font configs | `assetScopedRead`, standard write |
| LogoSets | `logo-sets` | Logo variants | `assetScopedRead`, standard write |
| IconographyGuidelines | `iconography-guidelines` | Icon style specs | `assetScopedRead`, standard write |
| ImageryGuidelines | `imagery-guidelines` | Photography/illustration guidelines | `assetScopedRead`, standard write |
| LayoutSystems | `layout-systems` | Grid and layout specs | `assetScopedRead`, standard write |
| Templates | `templates` | Marketing templates | Auth required; published or own, within accessible/unbranded brands |
| DownloadableAssets | `downloadable-assets` | Downloadable files (InDesign, etc.) | `assetScopedRead`, standard write |
| Guidelines | `guidelines` | Brand usage docs | Visibility + brand-scoped (incl. unbranded) |
| UserCreations | `user-creations` | User template instances | Owner-scoped (admin/sub-admin read all) |
| ComponentLibraries | `component-libraries` | Reusable brand template components | Brand-scoped read, standard write |
| SsoAuditLog | `sso-audit-log` | WordPress SSO emergency login audit | Admin read/delete, system write |
| Invitations | `invitations` | Brand/platform member invitations | Super-admin write, admin/own-invites read |
| ActivityLog | `activity-log` | Platform-wide audit trail | Admin read/delete, system write |
| Moodboards | `moodboards` | Curated visual reference boards | `brandScopedRead`, standard write |

**Global:** `PlatformSettings` (`platform-settings`, `src/globals/PlatformSettings.ts`) — admin-only read/update. Fields: `wordpressSsoEnabled`, `templateBuilderEnabled`, `yunohostSsoEnabled` (checkboxes), `featuredBrand` (→ brands), `platformName`, `platformLogo` (→ media), `footerSettings` group (`copyrightText`, `imprintContent` richText, `privacyPolicyUrl`, `footerLinks[]` with `label`/`url`).

## Roles & Shared Patterns

**Roles** (`Users.role`, default `viewer`): `admin` (Super-Admin), `sub-admin`, `creator`, `viewer`, `yunohost_setup` (transient SSO role pending TOTP — no data access). Helpers in `src/lib/access/roles.ts`: `isSuperAdmin`, `isSubAdminOrAbove`, `isCreatorOrAbove`. The Payload `role` field is read-only: better-auth owns roles and overwrites it per request, so change roles at `/dashboard/users`.

**Standard write access** (brand content collections: Brands, ColorPalettes, TypographySpecs, LogoSets, Iconography/ImageryGuidelines, LayoutSystems, DownloadableAssets, Guidelines, Templates, ComponentLibraries, Moodboards):

```typescript
create: ({ req }) => ['admin', 'sub-admin', 'creator'].includes(req.user?.role || ''),
update: ({ req }) => ['admin', 'sub-admin', 'creator'].includes(req.user?.role || ''),
delete: ({ req }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  if (['sub-admin', 'creator'].includes(req.user.role || '')) return { createdBy: { equals: req.user.id } }
  return false
},
```
(Brands uses `isSubAdminOrAbove` for create/update; Media uses `isCreatorOrAbove`.)

**`createdBy`**: read-only relationship set in `beforeChange` (`if (operation === 'create' && req.user) data.createdBy = req.user.id`) on Brands, Media, Templates, UserCreations, ComponentLibraries, Moodboards, Guidelines, DownloadableAssets and all asset-guideline collections.

**Shared hooks** (`src/lib/hooks/`, `src/lib/`):
- `appendCopyOnDuplicate` — field-level `beforeDuplicate` on the name/title field (appends localized `(${req.t('general:copy')})`, e.g. "(Copy)"/"(Kopie)").
- `cleanupOrphanedThumbnail(req, id, folder)` — Templates (`thumbnails`) and UserCreations (`creation-thumbnails`) in `afterChange` (thumbnail replaced) and `beforeDelete`.
- `logActivity(req, {...})` (`src/lib/activity-log.ts`) — writes `activity-log` entries; called from Brands and Templates hooks.
- Quotas (`src/lib/quotas.ts`): `checkTemplateQuota` (Templates `beforeChange` + compensating `afterChange` re-check that deletes the doc if over `brand.maxTemplates`), `checkStorageQuota` (Media `beforeChange`, brand `maxStorageMB`), `checkInvitationRateLimit` (Invitations `beforeChange`, `INVITATION_DAILY_LIMIT`, default 10).

**Search** (`@payloadcms/plugin-search` in `payload.config.ts`): indexes `color-palettes` (10), `templates` (10), `logo-sets` (20), `typography-specs` (20), `guidelines` (30), `downloadable-assets` (30), `iconography-guidelines` (40), `imagery-guidelines` (40), `layout-systems` (40) — number = default priority. `searchOverrides` adds read-only `description`, `metadata` (json), `slug`, `brandSlug` (indexed); populated in `beforeSync`.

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
  access: {
    admin: ({ req }) => isSubAdminOrAbove(req.user), // admin panel login
    read/create/update/delete: ({ req }) => isSuperAdmin(req.user),
  },
  hooks: {
    beforeChange: [/* Sync email changes to WordPress */],
    beforeDelete: [/* GDPR cascade: delete user-creations + templates, remove from brand members, null license.approver */],
    afterDelete: [/* Sync deletion to WordPress (skips if syncedFromBetterAuth context) */],
  },
  fields: [
    { name: 'name', type: 'text' },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'viewer',
      options: ['admin', 'sub-admin', 'creator', 'viewer', 'yunohost_setup'],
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
    beforeChange: [/* createdBy + non-admin creator added to members + auto-generate slug */],
    afterChange: [/* logActivity */],
    afterDelete: [/* logActivity */],
  },
  access: {
    read: async ({ req }) => {
      // Admin: all brands
      // yunohost_setup: none
      // Authenticated (any other role): public + member brands + unlisted (unless unlistedMembersOnly, default true)
      // Anonymous: public only
    },
    create: ({ req }) => isSubAdminOrAbove(req.user),
    update: /* admin; sub-admin only brands they're a member of */,
    delete: /* admin; sub-admin/creator own (createdBy) */,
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
    { name: 'pageVisibility', type: 'group' },  // Per-section visibility toggles (creator+ update)
    { name: 'members', type: 'relationship', relationTo: 'users', hasMany: true },  // Users with access to private brands (admin-only update)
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
  access: { read: assetScopedRead, /* + standard write access */ },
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
    { name: 'isPrivate', type: 'checkbox' },  // Hidden from viewers/anonymous (see assetScopedRead)
    { name: 'createdBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
  ],
}
```

`isPrivate` + `createdBy` exist on all `assetScopedRead` collections (ColorPalettes, TypographySpecs, LogoSets, IconographyGuidelines, ImageryGuidelines, LayoutSystems, DownloadableAssets).

## TypographySpecs

```typescript
// src/collections/TypographySpecs.ts
{
  slug: 'typography-specs',
  admin: { useAsTitle: 'name', group: 'Assets' },
  access: { read: assetScopedRead, /* + standard write access */ },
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
  access: { read: assetScopedRead, /* + standard write access */ },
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
  access: { read: assetScopedRead, /* + standard write access */ },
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
  access: { read: assetScopedRead, /* + standard write access */ },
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
  access: { read: assetScopedRead, /* + standard write access */ },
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
      if (isSubAdminOrAbove(req.user)) return true
      if (!req.user) return false  // Unauthenticated: no access
      // (published OR own) AND (brand in accessible brands OR no brand)
    },
    // + standard write access
  },
  hooks: {
    beforeChange: [/* createdBy + checkTemplateQuota on create */],
    afterChange: [/* Compensating quota re-check, logActivity, cleanupOrphanedThumbnail when thumbnail changes */],
    afterDelete: [/* logActivity */],
    beforeDelete: [/* cleanupOrphanedThumbnail */],
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'description', type: 'textarea' },
    { name: 'thumbnail', type: 'upload', relationTo: 'media' },  // Conditional: shown if autoGeneratePreview === false
    { name: 'autoGeneratePreview', type: 'checkbox', defaultValue: true },  // true → thumbnail rendered from canvas (BuilderContext / generate-preview API)
    { name: 'regeneratePreview', type: 'ui' },    // RegeneratePreviewButton; shown when autoGeneratePreview !== false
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
    read: async ({ req }) => {
      // sub-admin+: all
      // brandConstraint = brand in accessible brands OR no brand
      // creator: brandConstraint
      // other authenticated: visibility in [public, authenticated] AND brandConstraint
      // anonymous: visibility = public AND brandConstraint
    },
    // + standard write access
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
    read: assetScopedRead,  // brand-access.ts; respects isPrivate
    // + standard write access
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
      if (req.user.role === 'admin' || req.user.role === 'sub-admin') return true
      return { createdBy: { equals: req.user.id } }
    },
    create: ({ req }) => !!req.user && req.user.role !== 'yunohost_setup',
    // update/delete: admin → all, others → own (createdBy)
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
    { name: 'status', type: 'select', options: ['draft', 'final', 'exported'] },  // enum: draft | final | exported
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
    mimeTypes: ['image/*', 'application/pdf', 'application/zip', 'application/postscript'],
    imageSizes: [{ name: 'thumbnail', ... }],
  },
  access: {
    read: mediaRead,  // brand-access.ts (no per-item visibility field)
    create: ({ req }) => isCreatorOrAbove(req.user),
    update: ({ req }) => isCreatorOrAbove(req.user),
    delete: /* admin; sub-admin/creator own (createdBy) */,
  },
  hooks: {
    // Filename randomization: uploaded file renamed to `${randomUUID()}${ext}` on create/update
    beforeOperation: [/* args.req.file.name = randomUUID() + ext */],
    beforeChange: [/* createdBy + checkStorageQuota(req, brandId, filesize) on create */],
  },
  fields: [
    { name: 'alt', type: 'text', required: true },
    { name: 'folder', type: 'text' },
    { name: 'tags', type: 'array', fields: [{ name: 'tag', type: 'text' }] },
    { name: 'description', type: 'textarea' },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },  // drives mediaRead + storage quota
    { name: 'createdBy', type: 'relationship', relationTo: 'users' },
  ],
}
```

Files are served through `/api/media/file/[...filename]`, which enforces `mediaRead`.

## ComponentLibraries

```typescript
// src/collections/ComponentLibraries.ts
{
  slug: 'component-libraries',
  admin: { useAsTitle: 'name', description: 'Reusable brand components for template building' },
  access: {
    read: async ({ req }) => {
      // sub-admin+: all; authenticated: brand in accessible brands;
      // anonymous: adds `_status: published` — but drafts/versions are NOT enabled on this collection
    },
    // + standard write access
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
- **Access**: Brand-scoped read; standard write access (creator+, delete own)
- **Versions/drafts**: not configured (no `versions` key); the anonymous `_status` read clause has no backing field
- **canvasData**: Serialized Fabric.js Group (children array with type, position, style properties)
- **overridableFields**: Defines which child object properties users can customize per component
- **category**: Categorizes components in the ComponentsPanel (header, footer, card, button, social, custom)

## Brand-Scoped Access Control

Several collections use a shared access control utility from `src/lib/access/brand-access.ts`:

```typescript
// src/lib/access/brand-access.ts

// Brand IDs the user can read (via Brands access, overrideAccess: false; cached in req.context)
// yunohost_setup → [] (no data access until TOTP setup completes)
getAccessibleBrandIds(req: PayloadRequest): Promise<number[]>

// sub-admin+ → all; no accessible brands → false; else { brand: { in: brandIds } }
brandScopedRead: Access

// sub-admin+ → all; else { or: [{ brand: { exists: false } }, { brand: { in: brandIds } }] }
brandScopedReadWithUnbranded: Access

// Like brandScopedRead, but viewers/anonymous additionally need isPrivate != true
// (creators see private items)
assetScopedRead: Access

// Media: sub-admin+ → all; yunohost_setup → false;
// authenticated → brandScopedReadWithUnbranded; anonymous → brand in public/unlisted brands only
mediaRead: Access
```

Usage: `assetScopedRead` → ColorPalettes, TypographySpecs, LogoSets, IconographyGuidelines, ImageryGuidelines, LayoutSystems, DownloadableAssets. `brandScopedRead` → Moodboards. `mediaRead` → Media. Templates, Guidelines, ComponentLibraries inline `getAccessibleBrandIds`.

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
    delete: ({ req }) => req.user?.role === 'admin',
  },
  hooks: {
    afterChange: [
      // Purge entries older than AUDIT_LOG_RETENTION_DAYS (default 90) on each new insert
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
    create: ({ req }) => isSuperAdmin(req.user),
    update: ({ req }) => isSuperAdmin(req.user),
    delete: ({ req }) => isSuperAdmin(req.user),
  },
  hooks: {
    beforeChange: [/* checkInvitationRateLimit on create */],
  },
  fields: [
    { name: 'email', type: 'email', required: true },   // Invitee email address
    { name: 'isYunohostUser', type: 'checkbox' },       // OIDC (Pocket-ID) invite; + firstName, lastName,
    // pocketIdUserId
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'viewer',
      options: ['sub-admin', 'creator', 'viewer'],
    },
    { name: 'brand', type: 'relationship', relationTo: 'brands' },  // Optional brand access
    {
      name: 'tokenHash',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { readOnly: true },  // SHA-256 of the 64-char hex token (raw token only emailed)
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: ['pending', 'accepted', 'revoked', 'expired', 'failed'],
    },
    { name: 'expiresAt', type: 'date', required: true, admin: { readOnly: true } },  // 7 days from creation
    { name: 'invitedBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    { name: 'acceptedAt', type: 'date', admin: { readOnly: true } },  // Set on acceptance
  ],
}
```

**Status lifecycle:** `pending` → `accepted` (via `/api/invitations/accept`) | `revoked` (via `/api/invitations/[id]/revoke`) | `expired` (7-day expiry, validated on token check) | `failed` (provisioning failed; retry via `/api/invitations/[id]/retry`)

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
  // Entries written via logActivity() (src/lib/activity-log.ts)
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

Collections in `src/collections/` (all registered in `src/payload.config.ts`):
- `Users.ts`, `Media.ts`, `Brands.ts`
- `ColorPalettes.ts`, `TypographySpecs.ts`, `LogoSets.ts`
- `IconographyGuidelines.ts`, `ImageryGuidelines.ts`, `LayoutSystems.ts`
- `Templates.ts`, `DownloadableAssets.ts`, `Guidelines.ts`
- `UserCreations.ts`, `ComponentLibraries.ts`, `Moodboards.ts`
- `SsoAuditLog.ts`, `Invitations.ts`, `ActivityLog.ts`

Globals: `src/globals/PlatformSettings.ts`

Access helpers: `src/lib/access/roles.ts`, `src/lib/access/brand-access.ts`. Hooks: `src/lib/hooks/`, `src/lib/activity-log.ts`, `src/lib/quotas.ts`.

Configuration: `src/payload.config.ts`

See `AGENTS.md#collections` for advanced collection patterns.
