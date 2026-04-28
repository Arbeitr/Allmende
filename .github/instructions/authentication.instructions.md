# Authentication

Related: `api-routes.instructions.md`, `collections.instructions.md`, `AGENTS.md#access-control`

## Dual Auth Architecture

The platform uses **two authentication systems** bridged together:

| System | Purpose | Where Used |
|--------|---------|------------|
| **better-auth** | Primary auth, sessions, 2FA, admin operations | Frontend, API routes |
| **Payload CMS Auth** | Admin panel access (bridged from better-auth) | `/admin`, server-side operations |
| **WordPress SSO** | Emergency access, cross-platform login | WordPress sites |

## Roles

Three roles with hierarchical permissions (unified across better-auth, Payload, WordPress):

```typescript
// src/collections/Users.ts
{
  name: 'role',
  type: 'select',
  required: true,
  defaultValue: 'viewer',
  options: [
    { label: 'Admin', value: 'admin' },     // Full access
    { label: 'Creator', value: 'creator' }, // Create/edit content
    { label: 'Viewer', value: 'viewer' },   // Read-only access
  ],
  access: {
    update: ({ req }) => req.user?.role === 'admin',  // Only admins change roles
  },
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
import { admin } from "better-auth/plugins/admin"
import { twoFactor } from "better-auth/plugins"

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
  ],
  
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

```typescript
// Key exports from src/lib/rate-limiter.ts
checkAuthRateLimitByIP(ip: string): Promise<RateLimitResult>
recordAuthFailure(identifier: string): Promise<RateLimitResult>
checkUserLockout(identifier: string): Promise<RateLimitResult>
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

## WordPress SSO & Emergency Access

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
- `src/lib/auth.ts` - better-auth server configuration (2FA, admin plugin)
- `src/lib/auth-client.ts` - better-auth client hooks (2FA, admin)
- `src/lib/payload-auth-strategy.ts` - Payload ↔ better-auth bridge
- `src/lib/emergency-tokens.ts` - Emergency access token/backup code generation (9 exports)
- `src/lib/wordpress-sync.ts` - WordPress user lifecycle sync
- `src/lib/rate-limiter.ts` - Rate limiting (auth, telemetry, lockout, IP extraction)
- `src/lib/access/brand-access.ts` - Brand-scoped access control (getAccessibleBrandIds, brandScopedRead)
- `src/app/api/auth/[...all]/route.ts` - better-auth API handler
- `src/app/api/auth/emergency-credentials/route.ts` - Emergency credential generation
- `src/app/api/wordpress-telemetry/route.ts` - Emergency login telemetry
- `src/app/api/wordpress-sso/status/route.ts` - SSO monitoring dashboard
- `src/collections/SsoAuditLog.ts` - Emergency login audit trail

## Security Notes

See `AGENTS.md#access-control` for:
- Field-level access control
- Async access checks
- Common access patterns
- Security gotchas (Local API bypasses access by default)
