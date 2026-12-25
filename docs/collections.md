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

Source of truth: `src/collections/*.ts` (registered in `src/payload.config.ts`). The tables below list key fields and enum values only — check the source for labels, admin config and validation.

| Collection | Slug | Purpose | Read | Write |
|------------|------|---------|------|-------|
| Users | `users` | Authentication, profiles | Admin only | Admin only (panel login: sub-admin+) |
| Media | `media` | File uploads | `mediaRead` (inherits brand `accessLevel`) | `brandScopedWriteAccess({ allowUnbranded: true })` |
| Brands | `brands` | Brand identities | `accessLevel` + `members` | Create: sub-admin+; update: admin or sub-admin members; delete: admin or own (sub-admin/creator) |
| ColorPalettes | `color-palettes` | Brand color schemes | `assetScopedRead` | `brandScopedWriteAccess()` |
| TypographySpecs | `typography-specs` | Font configurations | `assetScopedRead` | `brandScopedWriteAccess()` |
| LogoSets | `logo-sets` | Logo variations | `assetScopedRead` | `brandScopedWriteAccess()` |
| LayoutSystems | `layout-systems` | Grid/spacing rules | `assetScopedRead` | `brandScopedWriteAccess()` |
| ImageryGuidelines | `imagery-guidelines` | Photo/illustration rules | `assetScopedRead` | `brandScopedWriteAccess()` |
| IconographyGuidelines | `iconography-guidelines` | Icon usage rules | `assetScopedRead` | `brandScopedWriteAccess()` |
| DownloadableAssets | `downloadable-assets` | Design files | `assetScopedRead` | `brandScopedWriteAccess()` |
| Templates | `templates` | Marketing templates | Published/own/accessible brands (auth only) | `brandScopedWriteAccess({ allowUnbranded: true })` |
| ComponentLibraries | `component-libraries` | Reusable canvas components | Accessible brands | `brandScopedWriteAccess({ allowUnbranded: true })` |
| Guidelines | `guidelines` | Brand documentation | Brand-scoped + `visibility` | `brandScopedWriteAccess({ allowUnbranded: true })` |
| Moodboards | `moodboards` | Curated visual reference boards | `brandScopedRead` | `brandScopedWriteAccess()` |
| UserCreations | `user-creations` | User-generated content | Owner (admin: all; sub-admin: + creations of accessible brands' templates) | Owner (admin: all) |
| Invitations | `invitations` | Team member invitations | Admin (others: own `invitedBy`) | Admin only |
| SsoAuditLog | `sso-audit-log` | SSO/emergency login audit | Admin only | Programmatic; delete: admin |
| ActivityLog | `activity-log` | Audit trail | Admin only | Programmatic; delete: admin |

Global: **PlatformSettings** (`src/globals/PlatformSettings.ts`) — `wordpressSsoEnabled` (default `true`), `templateBuilderEnabled` (default `true`), `yunohostSsoEnabled` (default `false`), `featuredBrand` → brands, `platformName`, `platformLogo` → media, `footerSettings` group. Admin-only.

Most content collections set `createdBy` on create, run `enforceBrandMembership` in `beforeChange`, and use `appendCopyOnDuplicate` on their name/title field.

## Core Collections

### Users

Source: `src/collections/Users.ts`. Auth collection; frontend sessions come from better-auth via the custom Payload auth strategy (`src/lib/payload-auth-strategy.ts`).

| Field | Type | Notes |
|---|---|---|
| `name` | text | |
| `role` | select | `admin` \| `sub-admin` \| `creator` \| `viewer` \| `yunohost_setup`; default `viewer`; read-only in Payload (better-auth is the source of truth; change roles at `/dashboard/users`) |
| `avatar` | upload → media | |
| `betterAuthId` | text | read-only, indexed |

**Roles:**
- **admin** (Super-Admin): full platform access, bypasses brand checks
- **sub-admin**: manage member brands and their content, Payload admin access
- **creator**: create/edit brand content and templates in member brands
- **viewer**: read-only, create user creations
- **yunohost_setup**: transient OIDC SSO user pending TOTP enrollment; no data access

**Hooks:** email changes and deletions sync to WordPress; `beforeDelete` removes the user's creations/templates and brand memberships.

### Media

File upload collection. There is **no per-item visibility field** — visibility is derived from the associated brand's `accessLevel`. Filenames are UUID-based (generated at upload time) to prevent enumeration.

File downloads go through `/api/media/file/[...filename]` (custom route that intercepts Payload's default endpoint), which enforces `mediaRead` before streaming the file from disk. Payload's native file endpoint has no access control by default — the custom route is required. The same route serves resized variants (`?w=&q=75`) for `next/image`; deleting a media document also removes its cached variants.

**Upload validation** (`src/lib/upload-validation.ts`, run in the `beforeOperation` hook for every create/update, including brand import): only an explicit allowlist is accepted (PNG, JPEG, WebP, GIF, AVIF, SVG, PDF, ZIP, EPS/AI, WOFF/WOFF2/TTF/OTF). The real type is detected from the file content (magic bytes, text sniff for SVG) and must match the extension; the client-declared MIME type is ignored. Violations are rejected with 400. SVGs are sanitized (`src/lib/svg-sanitize.ts`, DOMPurify): scripts, `on*` handlers, `<foreignObject>` and non-fragment `href`s are removed. Sanitize existing files with `pnpm sanitize:svgs` (`--dry-run` supported).

Access is enforced by `mediaRead` in `src/lib/access/brand-access.ts`:

| User | Can read |
|---|---|
| Admin | All media |
| Authenticated | Media from accessible brands, own uploads, shared media (user avatars, images of brandless Guidelines); sub-admin+ also all unbranded media |
| Anonymous | Only media explicitly from `public` or `unlisted` brands — unbranded files require auth |

`Media.brand` is filled automatically by the `syncMediaBrand` hook (`src/lib/hooks/`) when a brand document references unbranded media. Backfill existing files with `pnpm backfill:media-brand` (dry run; `--apply` to write; media shared by several brands is reported for manual review).

| Field | Type | Notes |
|---|---|---|
| `alt` | text | required |
| `folder` | text | |
| `tags` | array | `tag` |
| `description` | textarea | |
| `brand` | relationship → brands | visibility + storage quota |
| `createdBy` | relationship → users | read-only |

Upload sizes: `thumbnail` (300×300), `card` (600×400), `hero` (1920×1080). `beforeChange` checks `checkStorageQuota` on create.

## Brand Collections

### Brands

Core brand identity container. Uses `accessLevel` for brand-level visibility, `members` for private brand access, and `pageVisibility` for fine-grained control over individual portal sections.

**Sidebar fields:**
- `accessLevel` — controls who can access the brand at all (admin-only to change)
- `pageVisibility` — per-section anonymous visibility toggles (admin/creator to change)
- `members` — users with access to private brands and write access to the brand's content (admin-only to change; non-admin brand creators are added automatically)

**`accessLevel` values:**
- `public` — listed and accessible to everyone including anonymous
- `unlisted` — not listed, but accessible via direct URL to everyone. With `unlistedMembersOnly` (default on), logged-in non-members below admin also don't see it in the portal or `/admin`; the direct link keeps working
- `private` — only accessible to `members` (any role) and admins; sub-admins who aren't members get 404

**`pageVisibility` group** (all default `false`; only relevant for public/unlisted brands):

| Field | What it hides from anonymous visitors |
|---|---|
| `identityPrivate` | `/brand/[slug]/identity` page → redirects to `/login` |
| `voicePrivate` | `/brand/[slug]/voice` page → redirects to `/login` |
| `accessibilityPrivate` | `/brand/[slug]/accessibility` page → redirects to `/login` |
| `governancePrivate` | Governance section + nav card on hub page |

**Content tabs** (see source for all fields):

| Tab | Key fields |
|---|---|
| General | `name`, `slug` (auto from name), `tagline`, `description`, `logo` (primary/secondary/icon/logomark → media), `mission`, `values[]` |
| Identität | `vision`, `selfUnderstanding`, `targetAudience`, `goals[]`, `brandPromise`, `positioningStatement`, `uniqueValueProposition`, `brandStory`, `brandEssence`, `taglines[]` (`context`: `primary` \| `secondary` \| `campaign`) |
| Kommunikation | `tonalityMatrix[]` (`context`: `behoerdlich` \| `intern` \| `public-outreach`; `addressForm`: `sie` \| `du` \| `hybrid`; `genderingApproach`: `gender-star` \| `gender-colon` \| `neutral` \| `avoid`), `personality[]`, `voiceAttributes[]`, `languageGuidelines`, `terminologyGlossary[]`, `nameUsage`, `boilerplateCopy` |
| Barrierefreiheit | `colorContrastNotes`, `fontAccessibility`, `altTextGuidelines`, `inclusiveImageryNotes` |
| Governance | `brandContact`, `usageRights`, `lastReviewed` |
| Start Page | `startPageHero`, `startPageAnnouncements`, `startPageQuickLinks`, `startPageRecentActivity`, `featuredMoodboard` → moodboards, `hubHero` |
| Other | `footerSettings`, `maxTemplates` / `maxStorageMB` (admin-only quotas; 0 = unlimited), `createdBy` |

**Access:** read — admin all; authenticated (except `yunohost_setup`): `public` + member brands + `unlisted` brands unless `unlistedMembersOnly` (default `true`) hides them from non-members; anonymous: `public` (unlisted via direct slug lookup in `getBrandBySlug`). Create: sub-admin+. Update: admin, or sub-admin on member brands. Delete: admin, or sub-admin/creator on own brands.

**Hooks:** `createdBy` + auto-add non-admin creator to `members` on create; slug generation; activity logging; cascade delete of brand content.

### ColorPalettes

Brand color schemes. Uses `assetScopedRead` for access control, which enforces the `isPrivate` flag.

**`isPrivate` field** (sidebar checkbox, default `false`, admin/sub-admin/creator only):
- When `true`: hidden from anonymous visitors and `viewer`-role users, even on public brands
- When `false`: visible to anyone who can access the brand

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `type` | select | `primary` \| `secondary` \| `accent` \| `neutral` \| `semantic`; required |
| `description` | textarea | |
| `colorRatioGuidelines`, `colorOnPhotography` | richText | |
| `colors` | array (min 1) | `name`, `shade` (`100`–`900`), `hex` (validated), `rgb`, `cmyk`, `pantone`, `colorRatio` (0–100), `usage`, `contrastColor` |
| `accessiblePairs` | array | `foregroundColor`, `backgroundColor`, `contrastRatio`, `wcagLevel` (`AA` \| `AA-large` \| `AAA`), `useCase` |
| `brand` | relationship → brands | |
| `isPrivate` | checkbox | |

### TypographySpecs

Font configurations and usage rules. Uses `assetScopedRead`; supports `isPrivate` flag (same behavior as ColorPalettes).

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `category` | select | `heading` \| `subheading` \| `body` \| `display` \| `ui` \| `caption`; required. h1 → heading; h2–h3 → subheading (falls back to body); h4–h6 use the system font |
| `fontFamily` | text | required |
| `fallbackFonts` | array | `fontName` |
| `fontFile` | upload → media | WOFF2/WOFF/TTF/OTF |
| `googleFontUrl` | text | |
| `weights` | array | `weight` (`100`–`900`), `fontFile` |
| `styles` | group | `fontSize`, `lineHeight`, `letterSpacing`, `textTransform` (`none` \| `uppercase` \| `lowercase` \| `capitalize`) |
| `pairingRules`, `accessibilityNotes`, `usage` | richText | |
| `brand`, `isPrivate` | | as ColorPalettes |

### LogoSets

Logo variations for different contexts. Uses `assetScopedRead`; supports `isPrivate` flag (same behavior as ColorPalettes). One document per variant/format combination.

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `variant` | select | `primary` \| `secondary` \| `icon` \| `wordmark` \| `horizontal` \| `vertical` \| `monochrome` \| `reversed`; required |
| `format` | select | `full-color` \| `black` \| `white` \| `single-color`; required |
| `files` | group | `svg`, `png`, `jpg`, `eps`, `pdf` (→ media) |
| `construction` | group | `constructionImage`, `clearSpaceRatio`, `clearSpaceImage` |
| `dimensions` | group | `minimumSize` (width/height/unit), `clearSpace`, `aspectRatio` |
| `responsiveVersions` | array | `name`, `file`, `minWidth`, `maxWidth`, `context` (`web-desktop` \| `web-mobile` \| `app-icon` \| `social` \| `print-small` \| `print-large` \| `signage`) |
| `usage` | group | `description`, `dos[]`, `donts[]` |
| `brand`, `isPrivate` | | as ColorPalettes |

## Guidelines Collections

### Guidelines

Comprehensive brand documentation. Brandless guidelines are allowed.

| Field | Type | Notes |
|---|---|---|
| `title` | text | required |
| `slug` | text | required, unique |
| `category` | select | `overview` \| `logo` \| `colors` \| `typography` \| `imagery` \| `voice-tone` \| `templates` \| `resources` \| `contact`; required |
| `visibility` | select | `public` \| `authenticated` \| `internal`; default `authenticated` |
| `excerpt` | textarea | |
| `featuredImage` | upload → media | |
| `content` | richText | required |
| `sections` | array | `sectionTitle`, `sectionId`, `sectionContent`, `sectionType` (`text` \| `color-palette` \| `typography` \| `logo-gallery` \| `downloads` \| `do-dont` \| `image-carousel` \| `personality-traits` \| `tonality-matrix` \| `imagery-reference` \| `iconography-reference` \| `layout-reference` \| `template-gallery` \| `accessibility-info`) plus conditional refs (`colorPaletteRef`, `typographyRef`, `logoRef`, `imageryRef`, `iconographyRef`, `layoutRef`, `downloadableAssetsRef`, `brandRef`, `downloads[]`, `carouselItems[]`, `doDontItems[]` with `type`: `do` \| `dont`) |
| `relatedGuidelines` | relationship → guidelines | hasMany |
| `order` | number | default `0` |
| `showInNav` | checkbox | default `true` |
| `brand` | relationship → brands | optional |

**Read access** (always brand-scoped): admin all; sub-admin/creator all visibility levels; other authenticated users `public` + `authenticated`; anonymous `public` only.

## Template Collections

### Templates

Marketing material templates with brand enforcement. Uses a `status` field (not Payload drafts) and brand-scoped access. Includes auto-generate preview and orphaned thumbnail cleanup hooks.

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `description` | textarea | |
| `thumbnail` | upload → media | shown when `autoGeneratePreview` is off |
| `autoGeneratePreview` | checkbox | default `true`; `regeneratePreview` UI button (`RegeneratePreviewButton`) |
| `category` | select | `social-media` \| `print` \| `presentation` \| `email` \| `web-banner` \| `document` \| `signage` \| `other`; required |
| `subcategory` | text | |
| `tags` | array | `tag` |
| `format` | group | `width`, `height`, `preset` (`instagram-post` \| `instagram-story` \| `facebook-post` \| `linkedin-post` \| `linkedin-banner` \| `twitter-post` \| `youtube-thumbnail` \| `a4-portrait` \| `a4-landscape` \| `us-letter` \| `business-card` \| `custom`), `dpi` (default `72`) |
| `canvasData` | json | required; Fabric.js serialization |
| `editableElements` | array | `elementId`, `elementType` (`text` \| `image` \| `shape` \| `group`), `label`, `permissions` (`canEditContent`, `canMove`, `canResize`, `canRotate`, `canChangeColor`, `canChangeFont`), `constraints` (`allowedColors` → color-palettes, `allowedFonts` → typography-specs, `maxCharacters`, `minFontSize`, `maxFontSize`, `aspectRatioLocked`) |
| `lockedElements` | array | `elementId`, `reason` |
| `status` | select | `draft` \| `published` \| `archived`; default `draft` |
| `brand` | relationship → brands | optional |
| `createdBy` | relationship → users | read-only |

**Read access:** admin all; anonymous none; sub-admin all statuses within accessible (or brandless) brands; other users `published` or own, brand-scoped. Writes via `brandScopedWriteAccess({ allowUnbranded: true })`.

**Hooks:** `enforceBrandMembership`, `createdBy`, `checkTemplateQuota` on create/brand change, `cleanupOrphanedThumbnail` on thumbnail replace/delete.

### UserCreations

User-generated content from templates.

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `template` | relationship → templates | required |
| `canvasData` | json | required; modified Fabric.js canvas |
| `thumbnail` | upload → media | auto-generated |
| `status` | select | `draft` \| `final` \| `exported`; default `draft` |
| `exports` | array | `format` (`png` \| `jpg` \| `pdf` \| `svg`), `file` → media, `exportedAt` |
| `createdBy` | relationship → users | required, read-only |

**Access:** read — admin all; sub-admin own + creations of templates in accessible brands; others own only. Create: any authenticated user except `yunohost_setup`. Update/delete: admin or owner.

### DownloadableAssets

Design files for download. Uses `assetScopedRead`; supports `isPrivate` flag (same behavior as ColorPalettes).

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `type` | select | `business-card` \| `letterhead` \| `envelope` \| `email-signature` \| `presentation` \| `social-media` \| `document` \| `poster` \| `flyer` \| `banner` \| `name-badge` \| `other`; required |
| `description` | richText | |
| `previewImage` | upload → media | |
| `outputType` | select (hasMany) | `print-professional` \| `print-office` \| `digital-screen` \| `web` \| `video` |
| `templateFiles` | array | `file` → media (required), `format` (`indesign` \| `illustrator` \| `photoshop` \| `pdf` \| `word` \| `powerpoint` \| `excel` \| `google-docs` \| `google-slides` \| `figma` \| `canva` \| `sketch` \| `html` \| `png` \| `svg` \| `zip`), `description`, `fileMetadata` (`softwareVersion`, `fontsUsed[]` with `fontSource`: `embedded` \| `google` \| `adobe` \| `system` \| `custom`) |
| `specifications` | group | `dimensions` (`unit`: `mm` \| `cm` \| `px` \| `in`), `bleed`, `safeZone`, `colorMode` (`cmyk` \| `rgb` \| `both`), `resolution` |
| `socialMediaSpecs` | group | only for `type: social-media`; `platform` (hasMany), `aspectRatio` |
| `usageGuidelines` | richText | |
| `versioning` | group | `version`, `lastUpdated`, `changelog`, `relatedAssets` → downloadable-assets |
| `license` | group | `approver` → users, `usageScope` (`internal` \| `client` \| `public`), `restrictions` |
| `brand`, `isPrivate` | | as ColorPalettes |

### IconographyGuidelines

Icon style specifications and usage rules. Uses `assetScopedRead`; supports `isPrivate`.

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `style` | select | `outline` \| `filled` \| `duotone` \| `mixed`; required |
| `description`, `colorGuidelines` | richText | |
| `iconLibrary` | group | `name`, `url`, `version`, `license` |
| `specifications` | group | `strokeWidth`, `cornerRadius`, `gridSize`, `padding`, `opticalAlignment` |
| `sizingScale` | array | `name`, `size`, `strokeWidth`, `useCase` |
| `examples` | array | `name`, `file`, `category` (`navigation` \| `action` \| `communication` \| `status` \| `social` \| `other` \| `local-group` \| `event` \| `campaign` \| `partner`), `usage` |
| `affiliationSymbols` | group | `guidelines`, `placementRules` |
| `dos`, `donts` | array | `rule`, `example` |
| `brand`, `isPrivate` | | as ColorPalettes |

### ImageryGuidelines

Photography, illustration, and visual content direction. Uses `assetScopedRead`; supports `isPrivate`.

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `overview`, `practicalTips` | richText | |
| `photographyDirection` | group | `style`, `lighting`, `colorGrading`, `composition`, `subjectGuidelines` |
| `diversityGuidelines` | group | `principles[]`, `guidelines`, `avoidList[]` |
| `illustrationStyle` | group | `style`, `colorUsage`, `lineWeight`, `examples[]` |
| `dataVisualization` | group | `chartStyles`, `colorUsage`, `accessibilityNotes`, `examples[]` (`chartType`: `bar` \| `line` \| `pie` \| `donut` \| `area` \| `scatter` \| `table` \| `infographic`) |
| `patternsTextures` | group | `guidelines`, `library[]` |
| `goodExamples`, `badExamples` | array | `image`, `caption`, `whyGood` / `whyBad` |
| `imageSearchKeywords` | array | `keyword` |
| `brand`, `isPrivate` | | as ColorPalettes |

### LayoutSystems

Medium-neutral grids (screen, print, social, ...) rendered as SVG by `GridVisualizer`; the admin edit view shows a live preview (`GridPreviewField`, `GridFormatPresetField`). Uses `assetScopedRead`; supports `isPrivate`.

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `description` | richText | |
| `grids` | array | `name`, `medium` (`screen` \| `print` \| `social` \| `presentation` \| `signage` \| `packaging` \| `other`), `width`, `height`, `unit` (`px` \| `mm` \| `pt` \| `in`), `columns` (count, gutter, ratio e.g. `"2 1 1"`), `rows`, `margins`, `bleed` (print-like media), `safeZone`, `baseline`, `maxContentWidth` (screen), `breakpoints[]` (screen, px), `zones[]` (named column/row spans) |
| `spacingScale` | array | `name`, `value`, `unit` (`px` \| `mm` \| `pt` \| `rem`), `useCase` |
| `compositionRules`, `whiteSpaceGuidelines`, `alignmentRules` | richText | |
| `examples` | array | `name`, `image`, `description`, `context` (`website` \| `mobile` \| `print-a4` \| `print-a5` \| `presentation` \| `social` \| `email` \| `print-other` \| `signage` \| `packaging`) |
| `brand`, `isPrivate` | | as ColorPalettes |

### SsoAuditLog

Read-only audit trail for WordPress emergency logins (written by `POST /api/wordpress-telemetry`) and OIDC SSO logins (written by the `/api/auth/yunohost/*` routes). Admin read/delete only; created programmatically.

| Field | Type | Notes |
|---|---|---|
| `email` | text | required, indexed |
| `method` | select | `backup_code` \| `emergency_token` \| `yunohost_oidc`; required |
| `oidcSub` | text | OIDC `sub` claim |
| `stage` | select | `oidc_validated` \| `totp_verified` |
| `success` | checkbox | required |
| `ipAddress`, `userAgent`, `failureReason` | text | |
| `wordpressTimestamp` | number | |
| `alertsSent` | checkbox | |

Retention: on ~2% of inserts, entries older than `AUDIT_LOG_RETENTION_DAYS` (default 90) are purged in a separate transaction.

### Invitations

Manages team member invitations. When created, a unique 64-character hex token is generated and sent via email. Tokens expire after 7 days. Create/update/delete: Super-Admin only; read: admin, or invitations the user sent.

| Field | Type | Notes |
|---|---|---|
| `email` | email | required |
| `isYunohostUser` | checkbox | OIDC SSO invitation; requires `firstName` + `lastName` |
| `firstName`, `lastName` | text | |
| `pocketIdUserId` | text | read-only; cleared after acceptance (the Pocket-ID setup token is never stored) |
| `tokenHash`, `acceptedBy` | text | SHA-256 of the invitation token (raw token only in the email link); better-auth user id that accepted |
| `role` | select | `sub-admin` \| `creator` \| `viewer`; default `viewer` |
| `brand` | relationship → brands | optional; user is added as member on accept |
| `token` | text | unique, indexed, read-only |
| `status` | select | `pending` \| `accepted` \| `revoked` \| `expired` \| `failed`; default `pending` |
| `expiresAt` | date | now + 7 days |
| `invitedBy` | relationship → users | |
| `acceptedAt` | date | |

**Status lifecycle:** `pending` → `accepted` (via `/api/invitations/accept`) | `revoked` (via `/api/invitations/[id]/revoke`) | `expired` (after 7 days) | `failed` (Pocket-ID provisioning failed; retry via `/api/invitations/[id]/retry`)

Daily invitation limit is configurable via `INVITATION_DAILY_LIMIT` (default: 10 per admin user per day).

### ActivityLog

Platform-wide audit trail. Entries are written programmatically (`src/lib/activity-log.ts`); admin read/delete only.

| Field | Type | Notes |
|---|---|---|
| `action` | select | `create` \| `update` \| `delete` \| `publish` \| `login` \| `invitation_sent` \| `invitation_accepted` \| `invitation_failed` \| `invitation_retry_failed` \| `invitation_retry_success`; required |
| `collection` | text | required, indexed |
| `documentId` | text | indexed |
| `user` | relationship → users | indexed |
| `summary`, `ipAddress` | text | |

Retention: on ~2% of inserts, entries older than `ACTIVITY_LOG_RETENTION_DAYS` (default 180) are purged in a separate transaction (no cron job needed).

### Moodboards

Curated visual reference boards for brand inspiration. Max 50 items per board. Items are one of four types: `image`, `colorPalette`, `logo`, or `text`. Each item can specify a cell size (small 1×1, medium 2×1, large 2×2). Access: `brandScopedRead` + `brandScopedWriteAccess()`.

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `description` | textarea | |
| `brand` | relationship → brands | required, indexed |
| `status` | select | `draft` \| `published`; default `draft` |
| `items` | array (max 50) | `itemType` (`image` \| `colorPalette` \| `logo` \| `text`), `media`, `colorPalette` + `colorId`, `logo` → logo-sets, `textContent`, `textStyle` (`heading` \| `quote` \| `body`), `caption`, `size` (`small` \| `medium` \| `large`) |

### ComponentLibraries

Reusable Fabric.js groups for the template builder. Read: admin all, authenticated users accessible brands; writes via `brandScopedWriteAccess({ allowUnbranded: true })`.

| Field | Type | Notes |
|---|---|---|
| `name` | text | required |
| `brand` | relationship → brands | required |
| `category` | select | `header` \| `footer` \| `card` \| `button` \| `social` \| `custom`; default `custom` |
| `description` | textarea | |
| `canvasData` | json | required; Fabric.js Group serialization |
| `overridableFields` | array | `objectId`, `allowedProperties` (hasMany: `text` \| `fill` \| `fontFamily` \| `fontSize` \| `src`) |
| `thumbnail` | upload → media | |

## Access Control Patterns

### Role-Based Access

Use the helpers in `src/lib/access/roles.ts` instead of inline role checks:

```typescript
import { isSuperAdmin, isSubAdminOrAbove, isCreatorOrAbove } from '@/lib/access/roles'

const adminOnly = ({ req }) => isSuperAdmin(req.user)            // admin
const subAdminOrAbove = ({ req }) => isSubAdminOrAbove(req.user) // admin, sub-admin
const creatorOrAbove = ({ req }) => isCreatorOrAbove(req.user)   // admin, sub-admin, creator

// Owner or admin
const ownerOrAdmin = ({ req }) => {
  if (!req.user) return false
  if (isSuperAdmin(req.user)) return true
  return { createdBy: { equals: req.user.id } }
}
```

### Field-Level Access

```typescript
{
  name: 'isPrivate',
  type: 'checkbox',
  access: {
    update: ({ req }) => isCreatorOrAbove(req.user),
  },
}
```

## Query Examples

### Find Templates by Brand

```typescript
const templates = await payload.find({
  collection: 'templates',
  where: {
    brand: { equals: brandId },
    status: { equals: 'published' },
  },
  depth: 1,
  limit: 10,
  user,
  overrideAccess: false,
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
  user,
  overrideAccess: false,
})
```

### Complex Query with Relationships

```typescript
const templates = await payload.find({
  collection: 'templates',
  where: {
    and: [
      { status: { equals: 'published' } },
      { 'brand.slug': { equals: 'acme-corp' } },
      { category: { in: ['social-media', 'web-banner'] } },
    ],
  },
  depth: 1,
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
- [API Reference](./api-reference.md) - REST endpoints (GraphQL is disabled)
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

Brand content collections (ColorPalettes, TypographySpecs, LogoSets, LayoutSystems, ImageryGuidelines, IconographyGuidelines, DownloadableAssets use `assetScopedRead`; Moodboards uses `brandScopedRead`) use brand-scoped access control via `src/lib/access/brand-access.ts`:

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
- **unlisted**: Reachable by direct link for everyone; listed for authenticated users only if `unlistedMembersOnly` is off (or they are members)
- **private**: Visible only to `members` array (any role) and admins; anonymous and non-member sub-admins get 404

Writes (update/delete of a brand and its content) require membership for every access level; only `admin` bypasses.
