# Authentication

Related: `api-routes.instructions.md`, `collections.instructions.md`, `AGENTS.md#access-control`

## Dual Auth Architecture

The platform uses **two authentication systems** bridged together, plus two SSO providers:

| System | Purpose | Where Used |
|--------|---------|------------|
| **better-auth** | Primary auth, sessions, 2FA, admin operations | Frontend, API routes |
| **Payload CMS Auth** | Admin panel access (bridged from better-auth) | `/admin`, server-side operations |
| **WordPress SSO** | Emergency access, cross-platform login | WordPress sites |
| **OIDC SSO** | OIDC login via Pocket-ID (or another OIDC provider) + mandatory TOTP gate | SSO users |

## Roles

Persistent roles plus one transient role for OIDC SSO JIT provisioning (helpers: `isSuperAdmin`, `isSubAdminOrAbove`, `isCreatorOrAbove` in `src/lib/access/roles.ts`):

```typescript
// src/collections/Users.ts
{
  name: 'role',
  type: 'select',
  required: true,
  defaultValue: 'viewer',
  options: [
    { label: 'Super-Admin', value: 'admin' },                     // Full access
    { label: 'Sub-Admin', value: 'sub-admin' },                   // Admin panel + all brands, no user mgmt
    { label: 'Creator', value: 'creator' },                       // Create/edit content
    { label: 'Viewer', value: 'viewer' },                         // Read-only access
    { label: 'SSO Setup (pending TOTP)', value: 'yunohost_setup' }, // Transient
  ],
  access: {
    update: ({ req }) => req.user?.role === 'admin',  // Only admins change roles
  },
}
```

**`yunohost_setup`** is a transient role set by `/api/auth/yunohost/finalize` (Branch B) on JIT-provisioned SSO users during mandatory first-login 2FA enrollment. It is upgraded only by `completeYunohostSetup()` — to `viewer`, or to the invitation's role if an invitation was applied.

Data access is blocked centrally rather than per collection:
- `getAccessibleBrandIds()` returns `[]` → `brandScopedRead` / `assetScopedRead` / Templates / Guidelines see no brand content
- Brands `read` and `mediaRead` return `false`
- UserCreations `create: ({ req }) => !!req.user && req.user.role !== 'yunohost_setup'`

## Payload Auth (Server-Side)

### In API Routes

```typescript
// src/app/api/user-creations/route.ts
import { getPayload } from 'payload'
import { headers as getHeaders } from 'next/headers'
import config from '@/payload.config'

export async function POST(request: Request) {
  const headers = await getHeaders()
  const payload = await getPayload({ config: await config })
  
  // Authenticate request using Payload
  const { user } = await payload.auth({ headers })
  
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  
  // User is authenticated, proceed with operation
  const creation = await payload.create({
    collection: 'user-creations',
    data: {
      ...body,
      createdBy: user.id,
    },
  })
}
```

### In Server Components

```typescript
// Server components don't have session context by default
// Use Payload Local API directly for public data
import { getPayload } from 'payload'
import config from '@/payload.config'

export default async function Page() {
  const payload = await getPayload({ config: await config })
  
  // This runs with full admin access (Local API default)
  const { docs } = await payload.find({
    collection: 'templates',
    where: { status: { equals: 'published' } },
  })
}
```

## better-auth (Frontend)

### Server Configuration

```typescript
// src/lib/auth.ts
import { betterAuth } from "better-auth"
import { Pool } from "pg"
import { admin, twoFactor, genericOAuth } from "better-auth/plugins"

export const auth = betterAuth({
  database: new Pool({
    connectionString: process.env.DATABASE_URI,
  }),
  
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: process.env.NODE_ENV === "production",
  },
  
  session: {
    expiresIn: 60 * 60 * 24 * 7,  // 7 days
    updateAge: 60 * 60 * 24,      // Refresh within 1 day of expiry
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,             // 5 minute cache
    },
  },

  // Allow OIDC SSO to link to existing credential accounts by email
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['yunohost'],
    },
  },
  
  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "viewer",
        input: false,  // Prevent role setting during signup
      },
      twoFactorEnforcedAt: { type: "number", required: false }, // declared, unused
      lastTwoFactorNag: { type: "number", required: false },    // declared, unused
      remainingBackupCodes: { type: "number", required: false },
    },
  },
  
  plugins: [
    admin({
      defaultRole: "viewer",
      adminRoles: ["admin"],
    }),
    twoFactor({
      issuer: "Brand Platform",
      totpOptions: { digits: 6, period: 30 },
      backupCodeOptions: { amount: 10, length: 10 },
      skipVerificationOnEnable: false,
    }),
    // OIDC SSO, e.g. Pocket-ID — only registered when env vars are present
    ...(process.env.YUNOHOST_OIDC_DISCOVERY_URL
      ? [
          genericOAuth({
            config: [
              {
                providerId: 'yunohost',
                discoveryUrl: process.env.YUNOHOST_OIDC_DISCOVERY_URL,
                clientId: process.env.YUNOHOST_OIDC_CLIENT_ID!,
                clientSecret: process.env.YUNOHOST_OIDC_CLIENT_SECRET!,
                pkce: true,
                scopes: ['openid', 'email', 'profile'],
                disableImplicitSignUp: false,
                mapProfileToUser: () => ({ emailVerified: true }),
              },
            ],
          }),
        ]
      : []),
  ],
  
  onAPIError: {
    errorURL: '/login?yunohost_error=sso_failed',
  },
  
  databaseHooks: {
    user: {
      delete: { before: async (user) => {
        // Sync deletion to WordPress + delete Payload user
      }},
      create: { after: async (user) => {
        // Generate emergency credentials + sync to WordPress
      }},
    },
  },
})

export type Session = typeof auth.$Infer.Session
export type User = typeof auth.$Infer.Session.user
```

### Client Configuration

```typescript
// src/lib/auth-client.ts
"use client"
import { createAuthClient } from "better-auth/react"
import { adminClient, twoFactorClient } from "better-auth/client/plugins"

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  plugins: [adminClient(), twoFactorClient()],
})

export const { signIn, signUp, signOut, useSession, getSession } = authClient
export const twoFactor = authClient.twoFactor
```

### API Handler

```typescript
// src/app/api/auth/[...all]/route.ts
import { auth } from "@/lib/auth"
import { toNextJsHandler } from "better-auth/next-js"

export const { POST, GET } = toNextJsHandler(auth)
```

### Client Usage

```typescript
'use client'
import { useSession, signIn, signOut } from '@/lib/auth-client'

export function AuthButton() {
  const { data: session, isPending } = useSession()
  
  if (isPending) return <Spinner />
  
  if (session?.user) {
    return (
      <button onClick={() => signOut()}>
        Sign out ({session.user.email})
      </button>
    )
  }
  
  return (
    <button onClick={() => signIn.email({ email, password })}>
      Sign in
    </button>
  )
}
```

## Access Control Patterns

### Public Read

```typescript
access: {
  read: () => true,  // Anyone can read
}
```

### Authenticated Only

```typescript
access: {
  read: ({ req }) => Boolean(req.user),
}
```

### Role-Gated

```typescript
access: {
  create: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
  update: ({ req }) => ['admin', 'creator'].includes(req.user?.role || ''),
  delete: ({ req }) => req.user?.role === 'admin',
}
```

### Owner-Scoped (Row-Level)

```typescript
access: {
  read: ({ req }) => {
    if (!req.user) return false
    if (req.user.role === 'admin') return true
    return { createdBy: { equals: req.user.id } }  // Query constraint
  },
}
```

### Visibility-Based (Three Tiers)

```typescript
// Used in Guidelines, Media collections
access: {
  read: ({ req }) => {
    if (!req.user) return { visibility: { equals: 'public' } }
    if (['admin', 'creator'].includes(req.user.role || '')) return true
    return { visibility: { in: ['public', 'authenticated'] } }
  },
}
```

## Environment Variables

```bash
# Payload Auth
PAYLOAD_SECRET=your-payload-secret-min-32-chars

# better-auth
BETTER_AUTH_SECRET=your-better-auth-secret
BETTER_AUTH_URL=http://localhost:3000

# Database (shared)
DATABASE_URI=postgresql://user:pass@localhost:5432/brand_platform

# WordPress SSO
WORDPRESS_URL=https://your-wordpress-site.com
WORDPRESS_SSO_SECRET=shared-secret-for-hmac-and-jwt-signing
WORDPRESS_SSO_BACKUP_CODE_COUNT=10   # optional
```

## Payload ↔ better-auth Bridge

```typescript
// src/lib/payload-auth-strategy.ts
// Custom strategy that validates better-auth session cookies for Payload admin access

// Flow:
// 1. User logs in via better-auth (frontend)
// 2. better-auth sets session cookie
// 3. Payload validates cookie via custom strategy
// 4. If no Payload user exists, auto-creates from better-auth data
// 5. Returns Payload user for admin panel access

// Key functions:
getBetterAuthSession(headers)        // Extract session from request
findOrCreatePayloadUser(payload, betterAuthUser)  // Sync to Payload
authenticateWithBetterAuth(payload, headers)       // Main auth strategy
```

## Rate Limiting

`src/lib/rate-limiter.ts` uses `rate-limiter-flexible` with Postgres storage (`rate_limiter` table; in-memory under test). Auth/lockout/finalize checks fail closed (`unavailable: true` → 503); telemetry fails open.

| Limiter | Key | Limit | Window | Notes |
|---------|-----|-------|--------|-------|
| Auth by IP | IP address | 10 attempts | 60 sec | Sliding window |
| Auth user lockout | email/identifier | 5 failures | 15 min | Exponential backoff |
| Telemetry | Source IP | 60 requests | 60 sec | |
| Telemetry by URL | WordPress URL | 60 requests | 60 sec | |
| OIDC SSO finalize | IP address | 20 attempts | 60 sec | Applied to GET /api/auth/yunohost/finalize |

```typescript
// Key exports from src/lib/rate-limiter.ts
checkAuthRateLimitByIP(ip: string): Promise<RateLimitResult>
recordAuthFailure(identifier: string): Promise<RateLimitResult>
checkUserLockout(identifier: string): Promise<RateLimitResult>
checkYunohostFinalizeRateLimit(ip: string): Promise<RateLimitResult>
```

Configurable via env vars: `AUTH_RATE_LIMIT_PER_IP` (default: 10), `AUTH_FAILURE_LIMIT` (default: 5), `AUTH_LOCKOUT_BASE_SEC` (default: 900).

## Quotas

`src/lib/quotas.ts` enforces per-brand limits. All functions throw `APIError` with status 400 when a limit is exceeded.

```typescript
// Check template count against brand.maxTemplates
checkTemplateQuota(req: PayloadRequest, brandId: number): Promise<void>

// Check total Media filesize against brand.maxStorageMB (converted to bytes)
checkStorageQuota(req: PayloadRequest, brandId: number, incomingFileSize: number): Promise<void>

// Check invitations sent today against INVITATION_DAILY_LIMIT (default: 10)
checkInvitationRateLimit(req: PayloadRequest, userId: number): Promise<void>
```

Quota limits are set per-brand via `brand.maxTemplates` and `brand.maxStorageMB` fields. The invitation daily limit is a platform-wide env var.

## OIDC SSO (e.g. Pocket-ID)

SSO users authenticate via an OIDC provider, typically [Pocket-ID](https://github.com/pocket-id/pocket-id), a self-hosted OIDC provider. The integration uses better-auth's `genericOAuth` plugin with PKCE. A **mandatory TOTP verification step** is enforced after OIDC — holding an SSO account alone never creates a session.

> Identifiers (provider ID, routes, cookies, env vars, roles, functions, files) keep the legacy `yunohost` prefix for compatibility.

### Flow Overview

**Sign-in start**: server action `initiateYunohostSSO()` (`src/lib/actions/initiate-yunohost-sso.ts`) calls `auth.api.signInWithOAuth2({ providerId: 'yunohost', callbackURL: '/api/auth/yunohost/finalize' })` (callback hard-coded server-side) and forwards the state/PKCE cookies.

**JIT provisioning**: `genericOAuth` is configured with `disableImplicitSignUp: false`, so unknown OIDC users get a better-auth user automatically; `mapProfileToUser` requires an `email` claim and sets `emailVerified: true`. `account.accountLinking` (`enabled: true, trustedProviders: ['yunohost']`) links the OIDC account to an existing credential user with the same email.

**Branch A (returning user, 2FA configured):**
```
OIDC → /api/auth/yunohost/finalize → pending session (5-min) → /auth/yunohost/2fa → /api/auth/yunohost/complete → session → /dashboard
```

**Branch B (new JIT-provisioned user, no 2FA):**
```
OIDC → /api/auth/yunohost/finalize → role=yunohost_setup → /settings/two-factor?setup_required=1
  → completeYunohostSetup() (role → viewer or invitation role, session destroyed) → sign in again → [Branch A]
```

The TOTP *enrollment* page is `/settings/two-factor`; `src/app/(frontend)/auth/yunohost/2fa/` is only the TOTP *entry* page for Branch A. `/api/auth/yunohost/complete` does not change roles.

Invitations: an `__Host-yunohost_invitation` cookie (set by `set-invitation-cookie.ts`) is validated in finalize (pending + matching email + not expired); its id/brand are stored on the pending session and applied via `applyInvitationToUser()` in `complete` (Branch A) or `completeYunohostSetup()` (Branch B).

### Finalize Route Security Checks (`/api/auth/yunohost/finalize`)

1. Rate limit by IP (`checkYunohostFinalizeRateLimit`)
2. Feature flag (`yunohostSsoEnabled` via `getPlatformSettings`)
3. Session recency check (≤60 seconds old)
4. Immediate OIDC session sign-out (before any branch logic)
5. Branch A: create `yunohost_pending_sessions` record, set `__Host-yunohost_pending` cookie
6. Branch B: set `yunohost_setup` role, link temp credential account, set setup cookies

### Complete Route Security Checks (`/api/auth/yunohost/complete`)

1. `__Host-yunohost_pending` cookie — UUID v4 format validated
2. DB lookup with expiry check
3. Rate limit / lockout check by `userId`
4. TOTP replay prevention (90-sec, shared `yunohost_used_totp` table; atomic `claimTotpCode`, fails closed)
5. TOTP verified with ±1 period tolerance (±30s clock drift)
6. Session created, cookie signed with HMAC-SHA256 (same as better-call)

### `yunohost_pending_sessions` Table

Raw PostgreSQL table — NOT a Payload collection. Managed via `src/lib/yunohost-pending-sessions.ts`:

```typescript
// Key exports
createPendingSession(userId: string, invitationId?: number, brandId?: number): Promise<string>  // UUID, 5-min expiry
getPendingSession(id: string): Promise<PendingSession | null> // null if expired
deletePendingSession(id: string): Promise<void>
cleanupExpiredPendingSessions(): Promise<void>
countActivePendingSessions(): Promise<number>
getUserTotpSecret(userId: string): Promise<string | null>     // encrypted, for TOTP verify
```

Migration: `20260601_000000_yunohost_pending_sessions`

### `completeYunohostSetup()` Server Action

Located in `src/lib/actions/complete-yunohost-setup.ts`:

```typescript
// Security: Only callable by users with role === 'yunohost_setup'
export async function completeYunohostSetup(): Promise<{ success: boolean; error?: string }> {
  // 1. Get session, verify role === 'yunohost_setup'
  // 2. If __Host-yunohost_pending has an invitationId → applyInvitationToUser(); delete pending session
  // 3. If no invitation applied: upgrade role to 'viewer' via Payload (overrideAccess: true)
  // 4. Delete temporary credential account
  // 5. Destroy better-auth session
  // 6. Clear all setup cookies: __Host-yunohost_setup_pw, __Host-yunohost_2fa_setup,
  //    __Host-yunohost_pending, __Host-yunohost_invitation
}
```

### Middleware Guard

`src/proxy.ts` enforces the 2FA setup page when `__Host-yunohost_2fa_setup` cookie is present:

```typescript
const isSetupPending = request.cookies.has('__Host-yunohost_2fa_setup')
if (isSetupPending) {
  const allowed =
    pathname.startsWith('/settings/two-factor') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/better-auth')
  if (!allowed) {
    return NextResponse.redirect(new URL('/settings/two-factor?setup_required=1', request.url))
  }
}
```

> **CRITICAL — `__Host-` Cookie Deletion**: Never use `cookieStore.delete('__Host-...')` or
> `response.cookies.delete('__Host-...')` — these omit the `Secure` attribute and browsers
> silently ignore the deletion for `__Host-` prefix cookies (per RFC 6265bis).
>
> Always expire them explicitly:
> ```typescript
> // ✅ Correct
> cookieStore.set('__Host-name', '', { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 0 })
> // ❌ Wrong — silent no-op in production
> cookieStore.delete('__Host-name')
> ```

### Admin Monitoring

```typescript
// GET /api/yunohost-sso/status (admin only)
// Returns:
{
  config: {
    discoveryUrlConfigured: boolean,
    clientIdConfigured: boolean,
    clientSecretConfigured: boolean,
  },
  activePendingSessionsCount: number,
  recentEvents: SsoAuditLog[]  // method: yunohost_oidc
}
```

### Pocket-ID REST API

`src/lib/pocketid-api.ts` pre-creates Pocket-ID (SSO) accounts for invitation workflows.

**Authentication**: `X-API-KEY: <POCKET_ID_API_KEY>` header — NOT `Authorization: Bearer`.

```typescript
// Create user (called when isYunohostUser invitation is created)
POST /api/users
Body: { email, username: email, firstName, lastName, verified: true }
→ 201 { id: pocketIdUserId }

// One-time access token (15-min setup link)
POST /api/users/:id/one-time-access-token
Body: { ttl: 900 }
→ 200 { token: setupToken }

// Retry provisioning (admin triggers)
POST /api/invitations/:id/retry  →  calls createPocketIdUser + generateOneTimeAccessToken again
```

All functions: 3 attempts, exponential backoff (100–400 ms), throw `APIError` on permanent failure.

Required env vars:
```env
POCKET_ID_API_URL=https://pocket-id.yourdomain.com
POCKET_ID_API_KEY=your-admin-api-key
```

### WordPress → Platform Login

- **Primary path (used by the WP plugin)**: WordPress links to `/login?redirect=wordpress`. `getSafeRedirect()` (`src/lib/utils/safe-redirect.ts`) allows the `wordpress` sentinel; `LoginClient.tsx` then (after login, or immediately if already signed in) calls `POST /api/auth/wordpress-token` and navigates to the returned `redirectUrl`.
- **`/api/auth/wordpress-token`**: requires better-auth session + `wordpressSsoEnabled`; creator+ roles must have 2FA. Issues an HS256 JWT (`WORDPRESS_SSO_SECRET`, 60-s expiry, `jti`) and regenerates emergency backup codes when ≤2 remain. `GET` is a dev-only status probe (404 in production).
- **Challenge-response (`/api/auth/wp-challenge`)**: `GET` validates an HMAC-signed challenge (`nonce`, `timestamp`, `callback`, `signature`); if signed in it redirects back with a signed response (creator+ without 2FA go to `/settings/two-factor` instead), otherwise redirects to `/login?redirect=wordpress-sso&...`. `POST` (rate-limited, session required) re-validates the challenge and returns the response token. Note: `getSafeRedirect()` does not accept `wordpress-sso`, so the login page falls back to `/` for that redirect.

### Emergency Access System

When the Brand Platform is unreachable, WordPress provides emergency fallback login via **backup codes only** (no emergency JWTs):

```typescript
// src/lib/emergency-tokens.ts
// Backup codes: WORDPRESS_SSO_BACKUP_CODE_COUNT (default 10) one-time 8-char codes,
// PBKDF2-SHA256 (100k iterations) hashed; only hashes + salt are pushed to WordPress.
// Generated on: better-auth user creation, password change/reset, explicit regeneration,
// and wordpress-token when codes are nearly depleted.

generateBackupCodes(count?)                 // { codes, hashes, salt }
hashBackupCode(code, salt)                  // PBKDF2 hash
verifyBackupCode(code, hashes, salt)        // index of matching hash or -1
generateEmergencyCredentials()              // { backupCodes }
formatBackupCodesForDisplay(codes)          // UI-friendly format
generateBackupCodesDownload(codes, email)   // Text file content
```

### Emergency Credentials API

**`POST /api/auth/emergency-credentials`** — Regenerate backup codes for offline WordPress access.

- Requires better-auth session and `wordpressSsoEnabled`
- Rate limited (`checkAuthRateLimits`)
- Returns `{ success, backupCodes, backupCodesFormatted, backupCodesDownload }`
- Codes shown once; hashes synced to WordPress (invalidates previous codes)

### WordPress Telemetry

WordPress sends emergency login telemetry back to the Brand Platform:

- **Endpoint**: `POST /api/wordpress-telemetry`
- **Auth**: HMAC-SHA256 signature + timestamp (5-min window)
- **Data**: Emergency login events (email, method, success, IP, user agent)
- **Actions**: Audit logging, admin alerts for suspicious activity, credential regeneration
- **Security**: Zero-trust — logs data for audit but never modifies auth state

### SSO Audit Log

Emergency logins are tracked in the `sso-audit-log` collection:
- Admin read/delete, system write; purged after `AUDIT_LOG_RETENTION_DAYS` (default 90)
- See `collections.instructions.md#ssoauditlog`

## Two-Factor Authentication (2FA)

The platform supports TOTP-based 2FA with backup codes:

- **TOTP**: 6 digits, 30-second period
- **Backup codes**: 10 codes, 10 chars each (`backupCodeOptions: { amount: 10, length: 10 }`)
- **`skipVerificationOnEnable: false`**: a TOTP code must be verified when enabling 2FA
- **Frontend setup**: `/settings/two-factor` (also the forced OIDC Branch B enrollment page)
- **Client API**: `authClient.twoFactor` (enable, disable, verify)
- **Enforcement**: OIDC users always pass a TOTP gate; `wordpress-token` and `wp-challenge` (GET and POST) require 2FA for admin/sub-admin/creator (`isMissingWordPressSsoTwoFactor` in `src/lib/access/roles.ts`). `twoFactorEnforcedAt` and `lastTwoFactorNag` are declared as better-auth `additionalFields` but no code in `src/` currently reads or enforces them.

## Key Files

- `src/collections/Users.ts` - User collection with roles and auth strategy
- `src/lib/auth.ts` - better-auth server configuration (2FA, admin plugin, OIDC SSO)
- `src/lib/auth-client.ts` - better-auth client hooks (2FA, admin)
- `src/lib/payload-auth-strategy.ts` - Payload ↔ better-auth bridge
- `src/lib/emergency-tokens.ts` - Emergency backup code generation/hashing
- `src/lib/actions/initiate-yunohost-sso.ts` - Server Action: start OIDC sign-in
- `src/lib/invitation-helpers.ts` - `applyInvitationToUser()` (role/brand from invitation)
- `src/lib/utils/safe-redirect.ts` - Login redirect sanitizer (`wordpress` sentinel)
- `src/app/api/auth/wordpress-token/route.ts` / `wp-challenge/route.ts` - WordPress SSO login
- `src/lib/wordpress-sync.ts` - WordPress user lifecycle sync
- `src/lib/yunohost-pending-sessions.ts` - Raw PG operations for pending TOTP session table
- `src/lib/rate-limiter.ts` - Rate limiting (auth, telemetry, lockout, yunohost finalize, IP extraction)
- `src/lib/actions/complete-yunohost-setup.ts` - Server Action: finalize OIDC SSO JIT provisioning
- `src/lib/access/brand-access.ts` - Brand-scoped access control (getAccessibleBrandIds, brandScopedRead)
- `src/app/api/auth/[...all]/route.ts` - better-auth API handler
- `src/app/api/auth/emergency-credentials/route.ts` - Emergency credential generation
- `src/app/api/auth/yunohost/finalize/route.ts` - OIDC SSO callback + branch routing
- `src/app/api/auth/yunohost/complete/route.ts` - TOTP verification + session creation (Branch A)
- `src/app/api/wordpress-telemetry/route.ts` - Emergency login telemetry
- `src/app/api/wordpress-sso/status/route.ts` - WordPress SSO monitoring dashboard
- `src/app/api/yunohost-sso/status/route.ts` - OIDC SSO monitoring dashboard
- `src/app/(frontend)/auth/yunohost/2fa/` - TOTP entry UI (page.tsx + TotpForm.tsx)
- `src/app/(frontend)/settings/connected-accounts/page.tsx` - Link/unlink SSO account ("Single Sign-On (OIDC)")
- `src/collections/SsoAuditLog.ts` - Emergency login + OIDC SSO audit trail
- `src/migrations/20260601_000000_yunohost_pending_sessions.ts` - Pending sessions table migration

## Environment Variables

```bash
# Payload Auth
PAYLOAD_SECRET=your-payload-secret-min-32-chars

# better-auth
BETTER_AUTH_SECRET=your-better-auth-secret
BETTER_AUTH_URL=http://localhost:3000

# Database (shared)
DATABASE_URI=postgresql://user:pass@localhost:5432/brand_platform

# WordPress SSO
WORDPRESS_URL=https://your-wordpress-site.com
WORDPRESS_SSO_SECRET=shared-secret-for-hmac-and-jwt-signing

# OIDC SSO, e.g. Pocket-ID (optional — disables OIDC plugin if omitted)
YUNOHOST_OIDC_DISCOVERY_URL=https://pocket-id.yourdomain.com/.well-known/openid-configuration
YUNOHOST_OIDC_CLIENT_ID=brand-platform
YUNOHOST_OIDC_CLIENT_SECRET=your-pocket-id-client-secret
```

See `AGENTS.md#access-control` for:
- Field-level access control
- Async access checks
- Common access patterns
- Security gotchas (Local API bypasses access by default)
