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

Four roles (three persistent + one transient for OIDC SSO JIT provisioning):

```typescript
// src/collections/Users.ts
{
  name: 'role',
  type: 'select',
  required: true,
  defaultValue: 'viewer',
  options: [
    { label: 'Admin', value: 'admin' },                           // Full access
    { label: 'Creator', value: 'creator' },                       // Create/edit content
    { label: 'Viewer', value: 'viewer' },                         // Read-only access
    { label: 'SSO Setup (pending TOTP)', value: 'yunohost_setup' }, // Transient
  ],
  access: {
    update: ({ req }) => req.user?.role === 'admin',  // Only admins change roles
  },
}
```

**`yunohost_setup`** is a transient role assigned to JIT-provisioned SSO users during mandatory first-login 2FA enrollment. All data collections reject it. It is upgraded to `viewer` only by `completeYunohostSetup()`.

```typescript
// Standard guard pattern for data collections:
access: {
  read: ({ req: { user } }) => {
    if (user?.role === 'yunohost_setup') return false
    // ...rest of access control
  },
  create: ({ req }) => !!req.user && req.user.role !== 'yunohost_setup',
}
```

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
      twoFactorEnforcedAt: { type: "number", required: false },
      lastTwoFactorNag: { type: "number", required: false },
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
      backupCodeOptions: { length: 10, characterLength: 10 },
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
SSO_SHARED_SECRET=shared-secret-for-hmac-signing
EMERGENCY_TOKEN_SECRET=secret-for-emergency-jwt-tokens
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

`src/lib/rate-limiter.ts` uses `rate-limiter-flexible` with in-memory storage.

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

**Branch A (returning user, 2FA configured):**
```
OIDC → /api/auth/yunohost/finalize → pending session (5-min) → /auth/yunohost/2fa → /api/auth/yunohost/complete → session
```

**Branch B (new JIT-provisioned user, no 2FA):**
```
OIDC → /api/auth/yunohost/finalize → role=yunohost_setup → /settings/two-factor → completeYunohostSetup() → [Branch A]
```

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
4. TOTP replay prevention (90-sec in-memory `Map<userId, Map<code, expiresAt>>`)
5. TOTP verified with ±1 period tolerance (±30s clock drift)
6. Session created, cookie signed with HMAC-SHA256 (same as better-call)

### `yunohost_pending_sessions` Table

Raw PostgreSQL table — NOT a Payload collection. Managed via `src/lib/yunohost-pending-sessions.ts`:

```typescript
// Key exports
createPendingSession(userId: string): Promise<string>         // returns UUID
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
  // 2. Upgrade role to 'viewer' via Payload (overrideAccess: true)
  // 3. Delete temporary credential account
  // 4. Destroy better-auth session
  // 5. Clear all setup cookies: __Host-yunohost_setup_pw, __Host-yunohost_2fa_setup,
  //    __Host-yunohost_pending, __Host-yunohost_invitation
}
```

### Middleware Guard

`src/middleware.ts` enforces the 2FA setup page when `__Host-yunohost_2fa_setup` cookie is present:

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

### Emergency Access System

When the Brand Platform is unreachable, WordPress provides emergency fallback login:

```typescript
// src/lib/emergency-tokens.ts

// Emergency Tokens: 30-day signed JWTs, HMAC hash stored in WordPress
// Backup Codes: 10 one-time 8-char codes, PBKDF2 hashed
// Generated on: user creation, password changes
// Synced to WordPress (push-only, no reverse hashes)

// Key exports:
generateEmergencyToken(userId, email, name, role)  // 30-day JWT via jose
computeTokenVerificationHash(token)                 // SHA-256 for WP storage
verifyEmergencyToken(token)                         // Validate + decode JWT
generateBackupCodes(count?)                         // 10 random 8-char codes
hashBackupCode(code, salt)                          // PBKDF2 hashing
verifyBackupCode(code, hashedCode, salt)             // Compare backup code
generateEmergencyCredentials(user)                  // Full credential bundle
formatBackupCodesForDisplay(codes)                  // UI-friendly format
generateBackupCodesDownload(codes, userName)         // Text file content
```

### Emergency Credentials API

**`POST /api/auth/emergency-credentials`** — Generate emergency access credentials for offline WordPress access.

- Requires better-auth session
- Rate limited (per-user)
- Returns: 30-day JWT token, 10 backup codes, formatted display + download text
- Credentials shown once, never stored in plain text
- Syncs hashes to WordPress and invalidates previous credentials

### WordPress Telemetry

WordPress sends emergency login telemetry back to the Brand Platform:

- **Endpoint**: `POST /api/wordpress-telemetry`
- **Auth**: HMAC-SHA256 signature + timestamp (5-min window)
- **Data**: Emergency login events (email, method, success, IP, user agent)
- **Actions**: Audit logging, admin alerts for suspicious activity, credential regeneration
- **Security**: Zero-trust — logs data for audit but never modifies auth state

### SSO Audit Log

Emergency logins are tracked in the `sso-audit-log` collection:
- Admin read-only, auto-purged after 90 days
- See `collections.instructions.md#ssoauditlog`

## Two-Factor Authentication (2FA)

The platform supports TOTP-based 2FA with backup codes:

- **TOTP**: 6 digits, 30-second period
- **Backup codes**: 10 codes, 10 chars each
- **Skip verification**: Trusted devices remembered for 30 days
- **Frontend setup**: `/settings/two-factor`
- **Client API**: `authClient.twoFactor` (enable, disable, verify)

## Key Files

- `src/collections/Users.ts` - User collection with roles and auth strategy
- `src/lib/auth.ts` - better-auth server configuration (2FA, admin plugin, OIDC SSO)
- `src/lib/auth-client.ts` - better-auth client hooks (2FA, admin)
- `src/lib/payload-auth-strategy.ts` - Payload ↔ better-auth bridge
- `src/lib/emergency-tokens.ts` - Emergency access token/backup code generation (9 exports)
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
SSO_SHARED_SECRET=shared-secret-for-hmac-signing
EMERGENCY_TOKEN_SECRET=secret-for-emergency-jwt-tokens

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
