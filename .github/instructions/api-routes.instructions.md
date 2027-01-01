# API Routes

Related: `authentication.instructions.md`, `collections.instructions.md`, `AGENTS.md#endpoints`

## Route Structure

```
src/app/
├── api/
│   ├── auth/
│   │   ├── [...all]/
│   │   │   └── route.ts          # better-auth handler (sign-in, sign-up, 2FA, etc.)
│   │   ├── data-export/
│   │   │   └── route.ts          # GDPR data portability export (Article 20)
│   │   ├── emergency-credentials/
│   │   │   └── route.ts          # Generate emergency tokens + backup codes
│   │   ├── payload-bridge/
│   │   │   └── route.ts          # Bridge better-auth sessions to Payload CMS
│   │   ├── wordpress-token/
│   │   │   └── route.ts          # WordPress emergency token exchange
│   │   ├── wp-challenge/
│   │   │   └── route.ts          # WordPress SSO challenge flow
│   │   └── yunohost/
│   │       ├── complete/
│   │       │   └── route.ts      # OIDC SSO TOTP verification + session creation
│   │       └── finalize/
│   │           └── route.ts      # OIDC SSO callback (branch routing)
│   ├── brands/
│   │   ├── list/
│   │   │   └── route.ts          # List brands for admin dropdowns
│   │   ├── import/
│   │   │   └── route.ts          # Import brand from ZIP (brand-import.ts)
│   │   └── [id]/
│   │       ├── assets/
│   │       │   └── route.ts      # Aggregated brand assets (colors, typography, logos)
│   │       └── export/
│   │           └── route.ts      # Export brand as ZIP (brand-export.ts)
│   ├── health/
│   │   └── route.ts              # Health check (for WordPress SSO plugin)
│   ├── invitations/
│   │   ├── route.ts              # Create invitation (POST), list invitations (GET)
│   │   ├── accept/
│   │   │   └── route.ts          # Accept invitation after registration
│   │   ├── validate/
│   │   │   └── route.ts          # Pre-validate token (GET ?token=)
│   │   └── [id]/
│   │       ├── resend/
│   │       │   └── route.ts      # Resend invitation email + refresh expiry
│   │       ├── retry/
│   │       │   └── route.ts      # Retry failed Pocket-ID provisioning
│   │       └── revoke/
│   │           └── route.ts      # Revoke invitation (sets status: revoked)
│   ├── media/
│   │   └── file/
│   │       └── [...filename]/
│   │           └── route.ts      # Access-controlled media file serving (intercepts Payload default)
│   ├── offline-bundle/
│   │   └── route.ts              # PWA offline brand data bundle
│   ├── platform-logo/
│   │   └── route.ts              # Serves PlatformSettings.platformLogo file
│   ├── user-creations/
│   │   └── route.ts              # User creations CRUD
│   ├── v1/
│   │   └── templates/
│   │       ├── route.ts          # RESTful template creation API
│   │       └── [id]/
│   │           ├── route.ts      # Template by ID
│   │           ├── publish/
│   │           │   └── route.ts  # Publish draft template
│   │           └── generate-preview/
│   │               └── route.ts  # Generate template preview image
│   ├── wordpress-sso/
│   │   └── status/
│   │       └── route.ts          # WordPress SSO monitoring dashboard
│   ├── wordpress-telemetry/
│   │   └── route.ts              # Emergency login telemetry receiver
│   └── yunohost-sso/
│       └── status/
│           └── route.ts          # OIDC SSO monitoring dashboard (admin)
└── (payload)/
    └── api/
        └── [...slug]/
            └── route.ts          # Payload REST API (auto-generated)
```

## Route Summary

"Session" = `payload.auth()` (Payload JWT or better-auth cookie via the `better-auth` strategy) unless noted as better-auth (`auth.api.getSession`). "Flag" = route returns 403 when the PlatformSettings feature flag is off.

| Route | Methods | Auth | Purpose |
|-------|---------|------|---------|
| `/api/auth/[...all]` | GET, POST | Built-in | better-auth passthrough (`toNextJsHandler(auth)`): email/password, session, 2FA, OAuth2/OIDC callback, admin plugin endpoints |
| `/api/auth/data-export` | GET | Session | GDPR data portability export |
| `/api/auth/emergency-credentials` | POST | better-auth session, `wordpressSsoEnabled`, rate-limited | Regenerate WordPress backup codes |
| `/api/auth/payload-bridge` | GET | better-auth session, admin/sub-admin, `wordpressSsoEnabled` | Sync user into Payload, redirect to `/admin` (unauth → `/login?redirect=/admin`) |
| `/api/auth/wordpress-token` | POST | better-auth session (2FA for creator+), `wordpressSsoEnabled` | Issue 60-s HS256 JWT for WordPress login |
| `/api/auth/wordpress-token` | GET | None, dev only (404 in prod) | Config status probe |
| `/api/auth/wp-challenge` | GET | HMAC-signed challenge, `wordpressSsoEnabled` (2FA for creator+ when signed in) | Validate WP challenge; redirect back, to login or to 2FA setup |
| `/api/auth/wp-challenge` | POST | HMAC challenge + better-auth session (2FA for creator+), rate-limited | Return signed response token |
| `/api/auth/yunohost/finalize` | GET | Fresh OIDC session (≤60 s), IP rate limit, `yunohostSsoEnabled` | OIDC callback; Branch A (pending session → `/auth/yunohost/2fa`) or B (JIT → `yunohost_setup`) |
| `/api/auth/yunohost/complete` | POST | `__Host-yunohost_pending` cookie + TOTP, `yunohostSsoEnabled` | Verify TOTP, create session (Branch A) |
| `/api/brands/list` | GET | admin/sub-admin | List brands for admin dropdowns |
| `/api/brands/import` | POST | admin/sub-admin | Import brand ZIP |
| `/api/brands/[id]/assets` | GET | Session | Aggregated brand assets (parallel queries) |
| `/api/brands/[id]/export` | GET | admin/sub-admin | Export brand + media as ZIP |
| `/api/health` | GET, OPTIONS | None | Health check for WordPress plugin (CORS enabled) |
| `/api/invitations` | GET, POST | Super-admin | List and create invitations (optionally Pocket-ID user) |
| `/api/invitations/validate` | GET | None (token), IP rate-limited | Pre-validate invitation token (looked up by SHA-256 hash) |
| `/api/invitations/accept` | POST | None (token + email match), IP rate-limited | Atomically claim + apply invitation for the newly registered user (bound by user id) |
| `/api/invitations/[id]/resend` | POST | Super-admin | Resend invitation + refresh 7-day expiry |
| `/api/invitations/[id]/retry` | POST | Super-admin | Retry Pocket-ID provisioning for `failed` SSO invitations |
| `/api/invitations/[id]/revoke` | POST | Super-admin | Revoke `pending`/`failed` invitation |
| `/api/media/file/[...filename]` | GET | `mediaRead` (Payload or better-auth session; anonymous allowed for public/unlisted brands) | Access-controlled file serving |
| `/api/offline-bundle` | GET | Optional (queries run with `overrideAccess: false`) | PWA offline brand data bundle (rate-limited, 60 s per-user cache) |
| `/api/platform-logo` | GET | None (intentionally public) | Stream PlatformSettings logo |
| `/api/user-creations` | GET, POST | Session (both rate-limited; POST capped at 5 MB, per-user quota) | List own / create user creations |
| `/api/v1/templates` | POST | admin/sub-admin/creator | Create template |
| `/api/v1/templates/[id]` | GET | Session | Template by ID |
| `/api/v1/templates/[id]` | PATCH | admin/sub-admin, or creator on own template | Update template |
| `/api/v1/templates/[id]` | DELETE | Super-admin | Delete template |
| `/api/v1/templates/[id]/publish` | POST | admin/sub-admin/creator | Publish draft template |
| `/api/v1/templates/[id]/generate-preview` | POST | admin/sub-admin/creator | Stub: returns 501 (previews are generated client-side) |
| `/api/wordpress-sso/status` | GET | better-auth session, super-admin, `wordpressSsoEnabled` | WordPress SSO monitoring dashboard data |
| `/api/wordpress-telemetry` | POST, OPTIONS | HMAC | Emergency login audit telemetry (CORS for `WORDPRESS_URL`) |
| `/api/yunohost-sso/status` | GET | better-auth session, super-admin, `yunohostSsoEnabled` | OIDC SSO monitoring (config flags, pending sessions, recent audit events) |

## Authentication Check Pattern

Standard pattern for protected API routes:

```typescript
// src/app/api/user-creations/route.ts
import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import { NextResponse } from 'next/server'
import config from '@/payload.config'

export async function POST(request: Request) {
  try {
    // 1. Get headers and Payload instance
    const headers = await getHeaders()
    const payload = await getPayload({ config: await config })
    
    // 2. Authenticate user via Payload
    const { user } = await payload.auth({ headers })
    
    // 3. Check authentication
    if (!user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // 4. Parse request body
    const body = await request.json()

    // 5. Perform operation
    const creation = await payload.create({
      collection: 'user-creations',
      data: {
        name: body.name,
        template: body.template,
        canvasData: body.canvasData,
        status: body.status || 'draft',
        createdBy: user.id,
      },
    })

    return NextResponse.json({ doc: creation })
  } catch (error) {
    console.error('Error creating user creation:', error)
    return NextResponse.json(
      { error: 'Failed to save' },
      { status: 500 }
    )
  }
}
```

## Role-Based Authorization

```typescript
export async function DELETE(request: Request) {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers })

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Check role
  if (user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Proceed with admin operation
  await payload.delete({
    collection: 'templates',
    id: body.id,
  })

  return NextResponse.json({ success: true })
}
```

## GET with Query Parameters

```typescript
export async function GET(request: Request) {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers })

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Parse URL params
  const { searchParams } = new URL(request.url)
  const page = parseInt(searchParams.get('page') || '1', 10)
  const limit = parseInt(searchParams.get('limit') || '10', 10)
  const status = searchParams.get('status')

  const creations = await payload.find({
    collection: 'user-creations',
    where: {
      createdBy: { equals: user.id },
      ...(status && { status: { equals: status } }),
    },
    page,
    limit,
    sort: '-createdAt',
    depth: 1,
  })

  return NextResponse.json(creations)
}
```

## Dynamic Route Segments

```typescript
// src/app/api/v1/templates/[id]/route.ts (simplified)
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const payload = await getPayload({ config: await config })

  try {
    const template = await payload.findByID({
      collection: 'templates',
      id,
      depth: 2,
    })

    return NextResponse.json({ doc: template })
  } catch (error) {
    return NextResponse.json(
      { error: 'Template not found' },
      { status: 404 }
    )
  }
}
```

## File Upload Handling

```typescript
export async function POST(request: Request) {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  const { user } = await payload.auth({ headers })

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const formData = await request.formData()
  const file = formData.get('file') as File
  const alt = formData.get('alt') as string

  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  // Convert File to Buffer for Payload
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  const media = await payload.create({
    collection: 'media',
    data: {
      alt: alt || file.name,
    },
    file: {
      data: buffer,
      mimetype: file.type,
      name: file.name,
      size: file.size,
    },
  })

  return NextResponse.json({ doc: media })
}
```

## better-auth Handler

```typescript
// src/app/api/auth/[...all]/route.ts
import { auth } from "@/lib/auth"
import { toNextJsHandler } from "better-auth/next-js"

export const { POST, GET } = toNextJsHandler(auth)
```

This handles all better-auth routes:
- `POST /api/auth/sign-in/email` - Email/password login
- `POST /api/auth/sign-up/email` - Email/password signup
- `POST /api/auth/sign-out` - Logout
- `GET /api/auth/session` - Get current session
- `POST /api/auth/two-factor/*` - 2FA operations (enable, disable, verify)
- `POST /api/auth/change-password` - Change password
- `POST /api/auth/reset-password` - Password reset
- `POST /api/auth/forget-password` - Forgot password flow
- `GET /api/auth/oauth2/callback/yunohost` - genericOAuth (OIDC) callback → `callbackURL` `/api/auth/yunohost/finalize`
- `/api/auth/admin/*` (admin plugin, `adminRoles: ['admin']`): `list-users`, `create-user`, `set-role`, `ban-user`, `remove-user`, etc.

## Health Check

```typescript
// src/app/api/health/route.ts
// GET /api/health — Public, no auth
// Response: { status: "ok", timestamp } — never add the server version here
// CORS: Allows requests from WORDPRESS_URL
// Used by WordPress SSO plugin to determine offline fallback
```

## Offline Bundle

```typescript
// GET /api/offline-bundle?brand=<slug>
// Generates denormalized bundle of all brand data for PWA offline caching
// Response: {
//   brand, colorPalettes, typographySpecs, logoSets,
//   imageryGuidelines, iconographyGuidelines, layoutSystems,
//   guidelines, mediaManifest, version (hash), generatedAt
// }
```

## WordPress SSO Status

```typescript
// GET /api/wordpress-sso/status — Admin only
// Returns SSO health dashboard data:
// {
//   connection: { reachable, latencyMs, pluginVersion, wpVersion, ssoUsersCount },
//   config: { wordpressUrl, ssoSecretConfigured, emergencyTokenDays, backupCodeCount },
//   userCount, recentEvents: [audit log entries]
// }
```

## WordPress Telemetry

```typescript
// POST /api/wordpress-telemetry
// Auth: HMAC-SHA256 signature + timestamp (5-min window)
// Rate limit: 60 requests/min per IP
// Body: { events: [{ email, method, success, ip_address, user_agent, failure_reason, timestamp }], wordpress_url }
// Zero-trust: logs data for audit, never modifies auth state
// Actions: Create sso-audit-log entries, send admin alerts for 3+ failures
```

## V1 Templates API

```typescript
// POST /api/v1/templates — admin/sub-admin/creator
// Body: { name, description, category, brandId, format, formatType, tags, canvasData }
// Creates new template with status=draft

// GET /api/v1/templates/[id] — Authenticated
// PATCH /api/v1/templates/[id] — admin/sub-admin, or creator on own template (zod-validated body)
// DELETE /api/v1/templates/[id] — super-admin only

// POST /api/v1/templates/[id]/publish — admin/sub-admin/creator
// Publishes draft template (validates required fields, updates status to 'published')

// POST /api/v1/templates/[id]/generate-preview — admin/sub-admin/creator
// Not implemented server-side: returns 501; previews are generated client-side by the builder
```

## Emergency Credentials

```typescript
// POST /api/auth/emergency-credentials — better-auth session, wordpressSsoEnabled, rate-limited
// Regenerates WordPress emergency backup codes (no emergency JWT any more)
// Response: {
//   success: true,
//   backupCodes: string[],          // WORDPRESS_SSO_BACKUP_CODE_COUNT (default 10), PBKDF2-hashed for WP
//   backupCodesFormatted: string,
//   backupCodesDownload: string,    // Text file content
// }
// Side effects: Syncs hashes to WordPress via wordpress-sync.ts (invalidates old codes)
```

## Brand Assets Aggregation

```typescript
// GET /api/brands/[id]/assets — Authenticated
// Aggregates all brand assets in parallel queries:
// Response: {
//   colorPalettes: ColorPalette[],
//   typographySpecs: TypographySpec[],
//   logoSets: LogoSet[],
// }
```

## Brands List

```typescript
// GET /api/brands/list — Admin only
// Returns all brands for use in admin dropdowns (e.g., invitation form)
// Response: [{ id: number, name: string }]
// Limit: 200, depth: 0
```

## Invitations

```typescript
// GET /api/invitations — Admin only
// List all invitations (limit 100, depth 1)
// Response: { docs: Invitation[], totalDocs: number }

// POST /api/invitations — Admin only
// Create and email a new invitation
// Body: { email: string, role?: 'creator' | 'viewer', brand?: number }
// Validates email uniqueness, checks daily limit (INVITATION_DAILY_LIMIT, default: 10)
// Sends invite email via Resend, creates Invitations record with 7-day expiry
// Response: { doc: Invitation }

// GET /api/invitations/validate?token=<hex> — Public (no auth)
// Pre-validate an invitation token before showing registration form
// Response: { valid: boolean, email: string, role: string }
// Response 400 (expired, revoked, already accepted, or token not found)

// POST /api/invitations/accept — Public (token-based auth)
// Accept an invitation after the user has registered
// Body: { token: string }
// Sets invitation status: 'accepted', records acceptedAt
// Response: { success: true }

// POST /api/invitations/[id]/resend — Admin only
// Resend invitation email and refresh token + 7-day expiry window
// Response: { doc: Invitation }

// POST /api/invitations/[id]/revoke — Admin only
// Mark invitation as revoked (audit record is kept)
// Response: { doc: Invitation }
```

**Invitation status lifecycle:** `pending` → `accepted` | `revoked` | `expired`

## GDPR Data Export

```typescript
// GET /api/auth/data-export — Authenticated (better-auth session)
// Exports all user data as JSON file (GDPR Article 20 — Right to Data Portability)
// Returns downloadable JSON with Content-Disposition: attachment
// Response shape:
// {
//   exportedAt: string,       // ISO-8601 timestamp
//   user: { id, email, name, role, createdAt, updatedAt },
//   userCreations: [{ id, name, status, createdAt, updatedAt }],
//   ssoAuditLogs: [{ id, method, success, ipAddress, createdAt }],
// }
// Filename: brand-platform-data-export-{userId}.json
```

## Rate Limiting

Auth endpoints use `src/lib/rate-limiter.ts`:

| Limiter | Scope | Limit | Window |
|---------|-------|-------|--------|
| `authRateLimiterByIP` | Per IP | 10 attempts | 60 sec |
| `authFailureLimiterByUser` | Per user email | 5 failures | 15 min (exponential backoff) |
| `telemetryRateLimiter` | Per source IP | 60 requests | 60 sec |
| `telemetryByUrlRateLimiter` | Per WordPress URL | 60 requests | 60 sec |

Key functions:
- `checkAuthRateLimitByIP(ip)` — IP-based sliding window check
- `recordAuthFailure(identifier)` — Track failure + return lockout status
- `checkUserLockout(identifier)` — Check if user is locked out
- `getClientIP(req)` — Extracts IP from CF headers, X-Forwarded-For, etc.
- `getRateLimitHeaders(limiterRes)` — Formats `X-RateLimit-*` response headers

## Error Handling Pattern

```typescript
import { APIError } from 'payload'

export async function POST(request: Request) {
  try {
    // ... operation
  } catch (error) {
    // Payload-specific errors
    if (error instanceof APIError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      )
    }

    // Validation errors
    if (error.name === 'ValidationError') {
      return NextResponse.json(
        { error: 'Validation failed', details: error.data },
        { status: 400 }
      )
    }

    // Generic error
    console.error('API Error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
```

## Response Patterns

```typescript
// Success with data
return NextResponse.json({ doc: result })

// Success with list
return NextResponse.json({
  docs: results.docs,
  totalDocs: results.totalDocs,
  page: results.page,
  totalPages: results.totalPages,
})

// Created
return NextResponse.json({ doc: created }, { status: 201 })

// No content
return new NextResponse(null, { status: 204 })

// Error
return NextResponse.json({ error: 'Message' }, { status: 400 })
```

## Key Files

- `src/app/api/auth/[...all]/route.ts` - better-auth handler
- `src/app/api/auth/emergency-credentials/route.ts` - Emergency token + backup code generation
- `src/app/api/auth/payload-bridge/route.ts` - better-auth → Payload bridge
- `src/app/api/auth/wordpress-token/route.ts` - WordPress token exchange
- `src/app/api/auth/wp-challenge/route.ts` - WordPress SSO challenge
- `src/app/api/brands/[id]/assets/route.ts` - Aggregated brand assets
- `src/app/api/health/route.ts` - Health check for WordPress plugin
- `src/app/api/offline-bundle/route.ts` - PWA offline brand data
- `src/app/api/user-creations/route.ts` - User creations CRUD
- `src/app/api/v1/templates/route.ts` - RESTful template API
- `src/app/api/v1/templates/[id]/route.ts` - Template by ID
- `src/app/api/v1/templates/[id]/publish/route.ts` - Publish template
- `src/app/api/v1/templates/[id]/generate-preview/route.ts` - Preview generation
- `src/app/api/wordpress-sso/status/route.ts` - SSO monitoring
- `src/app/api/wordpress-telemetry/route.ts` - Emergency login telemetry
- `src/lib/auth.ts` - better-auth server config
- `src/lib/rate-limiter.ts` - Auth & telemetry rate limiting
- `src/lib/emergency-tokens.ts` - Emergency token/backup code generation & verification

See `AGENTS.md#endpoints` for advanced patterns including:
- Custom Payload endpoints (added to collections)
- Route parameters
- Response helpers
