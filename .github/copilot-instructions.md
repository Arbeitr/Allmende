# Brand Platform - AI Coding Instructions

Brand management platform for creating on-brand marketing materials.

## Stack

- **Payload CMS 3.x** (`@payloadcms/db-postgres`, Lexical rich text, `@payloadcms/plugin-search`) + **PostgreSQL**
- **Next.js 16** (App Router) + **React 19**
- **Fabric.js 7** for canvas-based template editing
- **Radix UI** + **Tailwind CSS 4** + **class-variance-authority** for UI
- **Icons**: `@tabler/icons-react` for all app UI; `lucide-react` appears only in shadcn-generated primitives (`src/components/ui/checkbox.tsx`, `select.tsx`) — use Tabler in new code
- **next-intl** (de/en), **Serwist** (PWA service worker)
- **better-auth** for frontend auth, **Payload auth** for admin/API
- **OIDC SSO (e.g. Pocket-ID)** (OIDC via better-auth `genericOAuth` plugin) for infrastructure SSO
- **Vitest** (integration) + **Playwright** (E2E)

## MANDATORY: Pre-Action Workflow

**BEFORE using `runSubagent`, `semantic_search`, or starting any multi-step work, follow this workflow.**

### Step 1: Classify the Request

| Type | Examples | Required Action |
|------|----------|-----------------|
| **Trivial** | "What's in file X?", simple code question | Proceed directly |
| **Implementation** | "Add field to collection", "Fix bug in X" | Feasibility check → Proceed |
| **Exploratory** | "How should I...", "What if I...", "Extend support for..." | **STOP → Ask user first** |

#### Trigger Phrases for Exploratory (STOP and ASK)

If user request contains these patterns, classify as **Exploratory** and **ask user to clarify scope BEFORE any research**:
- "How about...", "What about...", "What if..."
- "Should I...", "Could I...", "Can I extend..."
- "Thoughts on...", "Is it possible to..."
- Any question about architecture, integrations, future direction, or tradeoffs

### Step 2a: For Implementation Requests

1. **State feasibility assessment** (2-3 sentences, NO tools yet)
2. **Estimate complexity** using Cost Estimation table below
3. **If Medium+**: Confirm approach with user before proceeding
4. **Only after confirmation**: Begin implementation

### Step 2b: For Exploratory Requests (STRICT STATE MACHINE)

Exploratory requests have **Unknown** time and **Variable** token cost. You cannot estimate until scoped. Follow these states **in order** — no skipping:

```
STATE 1: DETECT & DECLARE
  → Output: "This is Exploratory — time/cost unknown until scoped."
  → Transition to STATE 2

STATE 2: GATHER ALL SCOPE (batch questions)
  → Ask ALL scope questions in ONE batch (deployment, versions, feature scope, constraints)
  → WAIT for answers — do NOT proceed
  → Transition to STATE 3

STATE 3: ESTIMATE
  → Now estimate: "Based on scope, this is [Small/Medium/Large/Complex]. Estimated: [time], [tokens]."
  → If Medium+: Ask for confirmation to proceed
  → Transition to STATE 4

STATE 4: RESEARCH
  → Launch subagent with focused, scoped prompt
```

**BLOCKING**: You cannot enter STATE 4 without completing STATES 1-3. No shortcuts.

### Hard Rules

**Issue or security advisory:** the repository is public. Never file a vulnerability (auth or access bypass, data exposure, injection, leaked secrets) as a public issue or describe it in a PR, commit, comment, test or doc while unfixed. Create a private draft security advisory instead; if unsure, ask first. Details: [AGENTS.md](../AGENTS.md#public-issue-or-security-advisory).

| DO | DO NOT |
|----|--------|
| Clarify ambiguous requirements with questions FIRST | Call `runSubagent` as first action on exploratory questions |
| For Implementation: State "This is [type]. Estimated: [complexity]" | Research deeply before clarifying user's actual goal |
| For Exploratory: State "This is Exploratory — time/cost unknown until scoped" | Estimate complexity before scoping is complete |
| Batch ALL scope questions before research | Ask one question, then research, then ask more |
| Launch expensive operations only after scoping + confirmation | Assume scope on architecture/integration questions |

### Using `ask_questions` Tool

Use the `ask_questions` tool (VS Code Copilot's native question feature) for user clarification.

**When to use:**
- Ambiguous or underspecified requirements
- Suspicious/off-topic requests that seem like mistakes
- Scoping exploratory requests (batch all questions in STATE 2)
- Confirming approach for Medium+ complexity tasks
- Choosing between multiple valid implementation approaches

**When NOT to use:**
- Trivial queries answerable from code/context
- Asking permission to continue or abort
- Confirming decisions you can reasonably make yourself
- Reporting problems (attempt to resolve instead)

**Best practices:**
- Batch related questions (max 4 per call)
- Provide 2-6 options per question
- Use `recommended: true` for your preferred approach (NOT for quizzes/tests)
- Keep headers ≤12 characters
- Provide brief context explaining what's being decided

**Example — Scoping exploratory request:**
```
ask_questions([
  { header: "Scope", question: "Which brands need this feature?", options: [...] },
  { header: "Timeline", question: "When do you need this?", options: [...] },
  { header: "Constraints", question: "Any technical constraints?", allowFreeformInput: true }
])
```

**Example — Validating suspicious request:**
```
ask_questions([{
  header: "Clarify",
  question: "This seems unusual for this codebase. Could you clarify what you're trying to achieve?",
  options: [
    { label: "This was a test" },
    { label: "I meant something else", description: "Let me explain" }
  ]
}])
```

---

## Architecture

```
src/
├── app/(frontend)/     # Public pages (brand portal, templates, assets, dashboard, settings, auth flows)
├── app/(payload)/      # Payload Admin panel (/admin)
├── app/api/            # Custom API routes (categories below)
├── collections/        # Payload collection configs
├── globals/            # Payload globals (PlatformSettings)
├── components/         # React components (ui/, layout/, brand/, template-builder/, admin/, assets/, search/)
├── i18n/               # next-intl config (de/en)
├── migrations/         # Payload Postgres migrations
└── lib/
    ├── access/         # brand-access.ts (getAccessibleBrandIds, brandScopedRead, assetScopedRead, mediaRead), roles.ts
    ├── actions/        # Server actions (brand cookie, YunoHost SSO setup, invitation cookie, platform settings)
    ├── canvas/         # serialization.ts + snapping/
    ├── hooks/          # React hooks (useCanvasHistory, useMediaQuery) + Payload hooks (appendCopyOnDuplicate, cleanupThumbnail)
    ├── layout/         # Grid geometry + presets for layout systems
    ├── lexical/        # Custom Lexical blocks (brandColor)
    ├── offline/        # PWA offline support (brand-store, sync-manager, session-cache)
    ├── utils/          # Helpers (extract-plain-text, get-brand-by-slug, safe-redirect, ...)
    └── *.ts            # Top-level modules:
                        #   auth:     auth.ts, auth-client.ts, payload-auth-strategy.ts, emergency-tokens.ts
                        #   SSO:      wordpress-sync.ts, pocketid-api.ts, yunohost-pending-sessions.ts
                        #   platform: env.ts, platform-settings.ts, quotas.ts, rate-limiter.ts, activity-log.ts, email.ts
                        #   brands:   brand-export.ts, brand-import.ts (ZIP), brand-cookie.ts
                        #   canvas:   canvas-history.ts, canvas-skeleton.ts
                        #   misc:     invitation-helpers.ts, search-types.ts, utils.ts (cn())
```

**API route categories** (`src/app/api/`):
- `auth/` — better-auth catch-all, OIDC/YunoHost `yunohost/finalize` + `yunohost/complete`, WordPress `wordpress-token` + `wp-challenge`, `emergency-credentials`, `data-export`, `payload-bridge`
- `brands/` — `list`, `[id]/assets`, `[id]/export` + `import` (ZIP)
- `invitations/` — create/list, `validate`, `accept`, `[id]/resend|retry|revoke`
- `v1/templates/` — CRUD, `[id]/publish`, `[id]/generate-preview`
- `user-creations/`, `offline-bundle/`, `media/file/`, `platform-logo/`, `health/`
- `wordpress-sso/status`, `wordpress-telemetry`, `yunohost-sso/status`

**Roles** (`users.role`, see `src/collections/Users.ts`): `admin` (Super-Admin), `sub-admin`, `creator`, `viewer` (default), `yunohost_setup` (transient SSO user pending TOTP setup; no brand/data access).

**Data flow**: Brands (with accessLevel: public/unlisted/private) → ColorPalettes/TypographySpecs/LogoSets/IconographyGuidelines/ImageryGuidelines/LayoutSystems → Templates + ComponentLibraries → UserCreations

**External integrations**: WordPress SSO (emergency access, telemetry, zero-trust audit), OIDC SSO e.g. Pocket-ID (mandatory TOTP gate, JIT provisioning), PWA offline mode (Service Worker + IndexedDB)

## Key Commands

```bash
pnpm dev                # Start dev server
pnpm devsafe            # Clean .next cache and start dev server
pnpm build              # Production build
pnpm start              # Start production server
pnpm payload            # Payload CLI
pnpm generate:types     # Regenerate payload-types.ts after schema changes
pnpm generate:importmap # Regenerate importMap after admin component changes
pnpm generate:pwa-icons # Generate PWA icons from source SVG
pnpm migrate:check      # Check schema sync; creates migration if out of sync (requires local postgres)
pnpm migrate:create     # Manually create a new Payload migration
pnpm seed               # Populate database with sample data
pnpm seed:gruenhof      # Add the fictional demo brand "Grünhof"
pnpm gc:thumbnails      # Garbage collect orphaned thumbnail media
pnpm gc:media-variants  # Remove orphaned/expired resized-image variants (.cache/media-variants)
pnpm test:email         # Send a test email (scripts/test-email.ts)
pnpm test               # test:int + test:e2e
pnpm test:int           # Vitest integration tests
pnpm test:e2e           # Playwright E2E tests (requires running server)
pnpm lint               # ESLint
tsc --noEmit            # Type-check without building (manual; no package script)
```

## Detailed Instructions

Topic-specific guidance in `.github/instructions/`:

| File | Purpose |
|------|---------|
| `template-system.instructions.md` | Fabric.js canvas, builder modes, component groups, snapping, history, export |
| `authentication.instructions.md` | Dual auth (Payload + better-auth), WordPress SSO, 2FA, roles |
| `collections.instructions.md` | Collections, relationships, access patterns |
| `frontend-patterns.instructions.md` | Server/Client components, data fetching, i18n, offline |
| `api-routes.instructions.md` | Custom API endpoints, auth, WordPress telemetry, offline bundle |
| `ui-components.instructions.md` | Radix UI, CVA variants, Tabler icons |
| `testing.instructions.md` | Vitest + Playwright setup |

**Further docs** (`docs/`): [architecture](../docs/architecture.md), [collections](../docs/collections.md), [authentication](../docs/authentication.md) (incl. OIDC SSO / Pocket-ID setup), [api-reference](../docs/api-reference.md), [template-system](../docs/template-system.md), [ui-components](../docs/ui-components.md), [admin-ui](../docs/admin-ui.md), [offline-mode](../docs/offline-mode.md), [development](../docs/development.md), [deployment](../docs/deployment.md), [environment-variables](../docs/environment-variables.md), [wordpress-sso](../docs/wordpress-sso.md), [wordpress-plugins](../docs/wordpress-plugins.md) (SSO, dashboard widget, user menu plugins), [quick-reference](../docs/quick-reference.md).

## Payload CMS Patterns

### Schema Changes (MANDATORY after field changes)

After modifying `src/collections/` or `src/globals/` in a way that affects the **database schema**, always run:

```bash
pnpm migrate:check   # creates + validates migration if needed, cleans up if not
```

Then commit `src/migrations/` before deploying. Without this, the Payload admin breaks silently (blank list views, "Something went wrong" on create).

**Triggers a migration** (DB-affecting changes):
- Adding/removing/renaming data fields (any type except `virtual`/`ui`)
- Adding new `options` values to a `select` field (PostgreSQL stores these as ENUMs)
- Changing a field's `type`
- Adding `index: true` or `unique: true` to a field
- Adding/removing sub-fields in `array` or `blocks`

**Does NOT trigger a migration** (metadata only):
- `label`, `admin.*`, `access`, `hooks`, `validate`, `defaultValue`
- `virtual` and `ui` field types
- Changing `required` (Postgres doesn't enforce `NOT NULL` via Payload)

**Reference `AGENTS.md`** for comprehensive Payload patterns including:
- Security-critical: Local API access control, transaction safety, hook loops
- Collection/field configuration patterns
- Access control (collection-level, field-level, row-level)
- Hooks, queries, custom endpoints
- Component development (Server vs Client)

**Reference `.cursor/rules/`** for topic-specific Payload documentation.

## Task Planning & Pre-Implementation Checks

### Feasibility Checklist

Before implementation, verify:
- [ ] **Technical fit**: Can this be built with Payload CMS + Next.js + Fabric.js?
- [ ] **Scope clarity**: Is the requirement unambiguous? If not, ASK.
- [ ] **Dependencies**: Are required packages available and compatible?
- [ ] **Breaking changes**: Will this affect existing functionality?
- [ ] **Security**: Does this introduce vulnerabilities?

### Cost Estimation

**For Implementation requests** (after feasibility check):

| Complexity | Time | Tokens | Action |
|------------|------|--------|--------|
| Trivial | <5 min | <1K | Proceed directly |
| Small | 5-15 min | 1-5K | Proceed |
| Medium | 15-60 min | 5-20K | **Confirm approach with user** |
| Large | 1-4 hrs | 20-100K | **Inform user, get confirmation** |
| Complex | 4+ hrs | 100K+ | **Require explicit confirmation** |

**For Exploratory requests**: Cannot estimate until scoped. Follow Step 2b state machine.

### Tool Selection
| Task | Approach | Why |
|------|----------|-----|
| Simple queries | Direct answer | No tools needed |
| Code search | `grep_search` / `semantic_search` | Fast, low-cost |
| Multi-step research | **Plan agent** | Structured exploration |
| Simple edits | Single file edit | Minimal tokens |
| Complex refactors | `multi_replace_string_in_file` | Batch efficiency |
| Clarification needed | `ask_questions` | See "Using `ask_questions` Tool" above |

### Subagent Usage

`runSubagent` is expensive. Before calling:
1. **For Exploratory**: Complete Step 2b states 1-3 first (declare → scope → estimate → confirm)
2. **For Implementation**: Confirm complexity and get user approval if Medium+
3. Verify simpler tools (`grep_search`, `read_file`) won't suffice
4. Provide specific, scoped prompt — not open-ended research

**Key insight**: Scoping isn't overhead — it makes subagent prompts efficient. An unscoped subagent does broad, expensive research. A scoped subagent does targeted work.

## Available Agents

| Agent | Usage |
|-------|-------|
| **Plan** | Research, multi-step planning, architecture exploration |

Use `Plan` agent for complex features requiring investigation before implementation.
