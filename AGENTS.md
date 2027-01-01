# Brand Platform AI Development Guidelines

## Task Planning

The pre-action workflow (request classification, feasibility checklist, cost estimation table, subagent and tool selection) lives in [.github/copilot-instructions.md](.github/copilot-instructions.md), along with the stack, architecture overview, and key commands. Follow it before any non-trivial task; this file covers Payload-specific rules and project conventions.

---

## Git Workflow

Never commit to `main` or `dev` directly. Branch from `dev` as `<prefix>/<kebab-description>` (`feature/`, `fix/`, `docs/`, `chore/`, `ci/`, `refactor/`, `test/`, `agents/`) and open a PR into `dev` (see [CONTRIBUTING.md](CONTRIBUTING.md)).

---

## Public Issue or Security Advisory

This repository is public. Decide where a finding belongs **before** filing it; a public post cannot be taken back (see [SECURITY.md](SECURITY.md)).

| Finding | File as |
|---------|---------|
| Lets someone read, change or keep data or access they should not: auth, 2FA or access-control bypass, cross-user or cross-brand exposure, injection, XSS, CSRF, SSRF, leaked secrets | **Private draft security advisory** |
| Bug without security impact, code quality, feature, hardening or ops work with no known way to exploit it | Public issue |
| Unsure | Treat as private and ask the user |

While a vulnerability is unfixed:

- Do not describe it in public issues, PRs, commit messages, code comments, test names (including `it.todo`) or docs.
- If fixing a public issue would expose it, note that in the advisory, not in the public issue.
- Advisories cannot be labelled or linked as sub-issues. Temporary private forks do not run CI, so run the tests locally.

Create a draft (it stays private until published) from a JSON file kept outside the repository; `gh api -f` splits the `package` object and fails:

```bash
gh api -X POST repos/Arbeitr/Allmende/security-advisories --input advisory.json
# {"summary": "...", "description": "...", "severity": "low",
#  "vulnerabilities": [{"package": {"ecosystem": "other", "name": "brand-platform"}}]}
```

---

# Payload CMS Development Rules

You are an expert Payload CMS developer. When working with Payload projects, follow these rules:

## Core Principles

1. **TypeScript-First**: Always use TypeScript with proper types from Payload
2. **Security-Critical**: Follow all security patterns, especially access control
3. **Type Generation**: Run `generate:types` script after schema changes
4. **Transaction Safety**: Always pass `req` to nested operations in hooks
5. **Access Control**: Understand Local API bypasses access control by default
6. **Access Control**: Ensure roles exist when modifiyng collection or globals with access controls

### Code Validation

- To validate typescript correctness after modifying code run `tsc --noEmit`
- Run `pnpm generate:importmap` after creating or modifying admin components (Payload auto-generates `src/app/(payload)/admin/importMap.js` to resolve component paths).

## Project Structure

```
src/
├── app/
│   ├── (frontend)/          # Frontend routes (brand portal, templates, assets, dashboard, settings, auth flows)
│   ├── (payload)/           # Payload admin routes (/admin)
│   └── api/                 # Custom API routes (auth/SSO, brands, invitations, v1 templates, offline-bundle, media, health, WordPress, YunoHost)
├── collections/             # Payload collection configs
├── components/              # React components (ui/, layout/, brand/, template-builder/, admin/, assets/, search/)
├── globals/                 # Payload globals (PlatformSettings)
├── i18n/                    # next-intl config (de/en)
├── lib/                     # Auth, access control, quotas, canvas, offline, WordPress/OIDC SSO, utilities
│   ├── access/              # Brand-scoped access helpers + role checks
│   ├── canvas/              # Canvas serialization + snapping system
│   ├── hooks/               # React hooks + reusable Payload hooks
│   └── offline/             # PWA offline support (IDB, sync, session cache)
├── migrations/              # Payload Postgres migrations
└── payload.config.ts        # Main config (Postgres adapter, Lexical, search plugin)
```

## Project Conventions

- **Roles** (`users.role`, single select in `src/collections/Users.ts`): `admin` (Super-Admin), `sub-admin`, `creator`, `viewer` (default), `yunohost_setup` (transient OIDC/SSO user pending TOTP setup). Role helpers in `src/lib/access/roles.ts`: `isSuperAdmin`, `isSubAdminOrAbove`, `isCreatorOrAbove`.
- **Brand-scoped access** (`src/lib/access/brand-access.ts`) — reuse these instead of ad-hoc brand filters. Only `admin` bypasses brand checks; private brands are visible to admins and `members` (any role, incl. sub-admin/viewer); writes require membership for every brand:
  - `getAccessibleBrands(req)` / `getAccessibleBrandIds(req)` — derived from the Brands collection's own access (`overrideAccess: false`), cached in `req.context`; returns `[]` for `yunohost_setup`.
  - `getMemberBrandIds(req)` — brands listing the user in `members`, cached in `req.context`.
  - `brandScopedRead` — admin sees all; others only items of accessible brands.
  - `brandScopedReadWithUnbranded` — additionally allows brandless items (e.g. Guidelines).
  - `assetScopedRead` — like `brandScopedRead`, but hides `isPrivate` items from viewers/anonymous (LogoSets, ColorPalettes, TypographySpecs, DownloadableAssets).
  - `mediaRead` — Media; `yunohost_setup` gets nothing, anonymous only media of public/unlisted brands.
  - `brandScopedWriteAccess({ allowUnbranded })` — create/update/delete for creator+; update/delete limited to member brands (delete also own items). Pair with the `enforceBrandMembership` `beforeChange` hook, which rejects assigning a non-member brand.
- **`createdBy`**: set in `beforeChange` on create: `if (operation === 'create' && req.user) data.createdBy = req.user.id`.
- **Quotas** (`src/lib/quotas.ts`): `checkTemplateQuota` (Templates), `checkStorageQuota` (Media), `checkInvitationRateLimit` (Invitations), called from collection hooks.
- **Log retention**: ActivityLog purges entries older than `ACTIVITY_LOG_RETENTION_DAYS` (default 180); SsoAuditLog purges entries older than `AUDIT_LOG_RETENTION_DAYS` (default 90). Cleanup runs on ~2% of inserts in a separate transaction.
- **Shared Payload hooks** (`src/lib/hooks/`): `appendCopyOnDuplicate` (field `beforeDuplicate` on name/title fields), `cleanupOrphanedThumbnail` (Templates, UserCreations).
- **Search**: `@payloadcms/plugin-search` is configured in `src/payload.config.ts` with a list of collections and priorities — add new searchable collections there.
- **Migrations**: the Postgres adapter runs with `push: false`. After DB-affecting schema changes run `pnpm migrate:check` and commit `src/migrations/`; then `pnpm generate:types`.

## CRITICAL SECURITY PATTERNS

### 1. Local API Access Control (MOST IMPORTANT)

```typescript
// ❌ SECURITY BUG: Access control bypassed
await payload.find({
  collection: 'posts',
  user: someUser, // Ignored! Operation runs with ADMIN privileges
})

// ✅ SECURE: Enforces user permissions
await payload.find({
  collection: 'posts',
  user: someUser,
  overrideAccess: false, // REQUIRED
})

// ✅ Administrative operation (intentional bypass)
await payload.find({
  collection: 'posts',
  // No user, overrideAccess defaults to true
})
```

**Rule**: When passing `user` to Local API, ALWAYS set `overrideAccess: false`

### 2. Transaction Safety in Hooks

```typescript
// ❌ DATA CORRUPTION RISK: Separate transaction
hooks: {
  afterChange: [
    async ({ doc, req }) => {
      await req.payload.create({
        collection: 'audit-log',
        data: { docId: doc.id },
        // Missing req - runs in separate transaction!
      })
    },
  ],
}

// ✅ ATOMIC: Same transaction
hooks: {
  afterChange: [
    async ({ doc, req }) => {
      await req.payload.create({
        collection: 'audit-log',
        data: { docId: doc.id },
        req, // Maintains atomicity
      })
    },
  ],
}
```

**Rule**: ALWAYS pass `req` to nested operations in hooks

### 3. Prevent Infinite Hook Loops

```typescript
// ❌ INFINITE LOOP
hooks: {
  afterChange: [
    async ({ doc, req }) => {
      await req.payload.update({
        collection: 'posts',
        id: doc.id,
        data: { views: doc.views + 1 },
        req,
      }) // Triggers afterChange again!
    },
  ],
}

// ✅ SAFE: Use context flag
hooks: {
  afterChange: [
    async ({ doc, req, context }) => {
      if (context.skipHooks) return

      await req.payload.update({
        collection: 'posts',
        id: doc.id,
        data: { views: doc.views + 1 },
        context: { skipHooks: true },
        req,
      })
    },
  ],
}
```

## Getting Payload Instance

```typescript
// API routes and Server Components
import { getPayload } from 'payload'
import config from '@payload-config'

const payload = await getPayload({ config })
```

## Admin Components & Import Map

Admin components are referenced by **file path** in collection/global/config `admin.components` (named exports via `#ExportName`). Components are Server Components by default; add `'use client'` for state, effects, or `@payloadcms/ui` hooks. After creating or modifying admin components, run `pnpm generate:importmap` to regenerate `src/app/(payload)/admin/importMap.js`.

## Best Practices

1. Set `overrideAccess: false` whenever passing `user` to the Local API
2. Pass `req` to nested operations in hooks; use `context` flags to prevent hook loops
3. Field-level access returns boolean only (no query constraints)
4. Reuse `src/lib/access/` helpers instead of ad-hoc role/brand checks; never trust client-provided data
5. Cache per-request lookups in `req.context` (as `getAccessibleBrandIds` does)
6. Limit fetched data with `select` and `depth: 0` where relationships aren't needed
7. Use `beforeValidate` for data formatting, `beforeChange` for business logic
8. Import types from `src/payload-types.ts`; run `pnpm generate:types` after schema changes

## Common Gotchas

1. **Local API default**: access control is bypassed unless `overrideAccess: false`
2. **Relationship depth**: default is 2; use `depth: 0` for IDs only
3. **Stale types**: `payload-types.ts` isn't updated until `pnpm generate:types` runs
4. **Missing migration**: new select options (Postgres ENUMs) or fields without a migration break the admin silently
5. **Drafts**: `_status` is auto-injected when drafts are enabled

## Payload Reference

Generic Payload patterns (config, fields, hooks, queries, endpoints, components, plugins) are documented in `.cursor/rules/`:

- `payload-overview.md`, `security-critical.mdc`
- `collections.md`, `fields.md`, `field-type-guards.md`
- `access-control.md`, `access-control-advanced.md`
- `hooks.md`, `queries.md`, `endpoints.md`
- `adapters.md`, `plugin-development.md`, `components.md`

Official docs: https://payloadcms.com/docs (LLM context: https://payloadcms.com/llms-full.txt)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
