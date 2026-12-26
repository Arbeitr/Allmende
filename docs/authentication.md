# Authentication

Brand Platform uses [better-auth](https://www.better-auth.com/) for authentication with Admin, Two-Factor Authentication, and OIDC SSO (generic OAuth) plugins.

## Configuration

### Server Setup (`src/lib/auth.ts`)

```typescript
import { betterAuth } from "better-auth"
import { admin, twoFactor, genericOAuth } from "better-auth/plugins"
import { Pool } from "pg"

export const auth = betterAuth({
  database: new Pool({
    connectionString: process.env.DATABASE_URI,
  }),
  
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  
  // Email/password authentication
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: process.env.NODE_ENV === "production",
  },
  
  // Session configuration
  session: {
    expiresIn: 60 * 60 * 24 * 7,  // 7 days
    updateAge: 60 * 60 * 24,      // Refresh if < 1 day left
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,             // 5 minute cache
    },
  },
  
  // User fields
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "viewer",
        input: false,  // Can't set during signup
      },
      twoFactorEnforcedAt: {
        type: "number",
        required: false,
        input: false,  // Declared, unused
      },
      lastTwoFactorNag: {
        type: "number",
        required: false,
        input: false,  // Declared, unused
      },
      remainingBackupCodes: {
        type: "number",
        required: false,
        defaultValue: 10,
        input: false,  // Synced from WordPress telemetry
      },
    },
  },
  
  // Database hooks for user lifecycle
  databaseHooks: {
    user: {
      delete: {
        before: async (user) => {
          // Sync deletion to WordPress + Payload
        },
      },
      create: {
        after: async (user) => {
          // Generate emergency credentials and sync to WordPress
        },
      },
    },
  },
  
  plugins: [
    // Admin plugin for user management
    admin({
      defaultRole: "viewer",
      adminRoles: ["admin"],
    }),
    
    // Two-Factor Authentication
    twoFactor({
      issuer: "Brand Platform",
      totpOptions: {
        digits: 6,
        period: 30,
      },
      backupCodeOptions: {
        amount: 10,
        length: 10,
      },
      skipVerificationOnEnable: false,
    }),
  ],
  
  // Password change hooks
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      // On password change: invalidate WordPress sessions
      // and regenerate emergency credentials
    }),
  },
  
  // Cross-subdomain cookies (for production)
  advanced: {
    crossSubDomainCookies: {
      enabled: process.env.NODE_ENV === "production",
      domain: process.env.SSO_COOKIE_DOMAIN,
    },
  },
})
```

### Client Setup (`src/lib/auth-client.ts`)

```typescript
"use client"

import { createAuthClient } from "better-auth/react"
import { adminClient, twoFactorClient } from "better-auth/client/plugins"

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  plugins: [
    adminClient(),
    twoFactorClient(),
  ],
})

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  getSession,
} = authClient

export const twoFactor = authClient.twoFactor
```

## Usage

### Sign In

```typescript
import { signIn } from '@/lib/auth-client'

const handleLogin = async (email: string, password: string) => {
  const { data, error } = await signIn.email({
    email,
    password,
    callbackURL: '/dashboard',
  })
  
  if (error) {
    console.error('Login failed:', error.message)
  }
}
```

### Sign Up

```typescript
import { signUp } from '@/lib/auth-client'

const handleSignUp = async (name: string, email: string, password: string) => {
  const { data, error } = await signUp.email({
    name,
    email,
    password,
  })
  // New user gets role: "viewer" by default
}
```

### Check Session (Client Component)

```typescript
'use client'
import { useSession } from '@/lib/auth-client'

export function UserInfo() {
  const { data: session, isPending } = useSession()
  
  if (isPending) return <Spinner />
  if (!session) return <LoginButton />
  
  return <span>Hello, {session.user.name}</span>
}
```

### Check Session (Server Component)

```typescript
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'

export default async function ProtectedPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  })
  
  if (!session) {
    redirect('/login')
  }
  
  return <div>Welcome, {session.user.name}</div>
}
```

### Sign Out

```typescript
import { signOut } from '@/lib/auth-client'

const handleLogout = async () => {
  await signOut({
    fetchOptions: {
      onSuccess: () => {
        router.push('/login')
      },
    },
  })
}
```

## Admin Operations

Requires user with `role: "admin"`.

### List Users

```typescript
const { data } = await authClient.admin.listUsers({
  query: {
    limit: 50,
    offset: 0,
    sortBy: 'createdAt',
    sortDirection: 'desc',
    searchField: 'email',
    searchValue: 'john',
    searchOperator: 'contains',
  },
})
// data.users, data.total
```

### Create User

```typescript
const { data, error } = await authClient.admin.createUser({
  email: 'newuser@example.com',
  password: 'securePassword123',
  name: 'New User',
  role: 'creator',
})
```

### Set Role

```typescript
await authClient.admin.setRole({
  userId: 'user-id',
  role: 'admin',  // or 'creator', 'viewer'
})
```

### Ban/Unban User

```typescript
// Ban with reason and expiry
await authClient.admin.banUser({
  userId: 'user-id',
  banReason: 'Violation of terms',
  banExpiresIn: 60 * 60 * 24 * 7,  // 7 days
})

// Unban
await authClient.admin.unbanUser({
  userId: 'user-id',
})
```

### Delete User

```typescript
await authClient.admin.removeUser({
  userId: 'user-id',
})
```

### Impersonate User

```typescript
// Start impersonation (creates session as target user)
await authClient.admin.impersonateUser({
  userId: 'user-id',
})

// Stop impersonation (return to admin account)
await authClient.admin.stopImpersonating()
```

## Invite-only Registration

Email/password sign-up (`POST /api/auth/sign-up/email`) is rejected server-side (`hooks.before` in `src/lib/auth.ts`) unless the body carries an `invitationToken` for a pending, unexpired, non-SSO invitation whose email matches the sign-up email. OIDC JIT provisioning and the admin plugin do not use this path. Emergency credentials are synced to WordPress only for verified users: after email verification (`emailVerification.afterEmailVerification`), after invitation acceptance (`/api/invitations/accept`), or immediately for already-verified (OIDC) users.

## Two-Factor Authentication

### Enable 2FA

```typescript
import { twoFactor } from '@/lib/auth-client'

// Enable TOTP (returns QR code URI)
const { data } = await twoFactor.enable()
// data.totpURI - use to generate QR code

// Verify TOTP code to confirm setup
await twoFactor.verifyTotp({ code: '123456' })
```

### Verify 2FA on Login

```typescript
// After sign-in returns 2FA challenge:
await twoFactor.verifyTotp({ code: '123456' })

// Or use backup code:
await twoFactor.verifyBackupCode({ code: 'ABCDEFGHIJ' })
```

### 2FA Requirements

| Role | 2FA Required |
|------|-------------|
| admin | Mandatory for WordPress SSO |
| sub-admin | Mandatory for WordPress SSO |
| creator | Mandatory for WordPress SSO |
| viewer | Optional |

2FA configuration:
- **TOTP**: 6-digit codes, 30-second window
- **Backup codes**: 10 codes, 10 characters each
- **Trusted devices**: Not enabled (`skipVerificationOnEnable: false`)

## Payload CMS Bridge

Better-auth is the primary auth system. Payload CMS has its own session for the admin panel.

**Flow**: better-auth session → `/api/auth/payload-bridge` → Payload session (cookie: `payload-token`)

The bridge (`src/lib/payload-auth-strategy.ts`) syncs user data and role mapping between the two systems.

## Emergency Access

For offline WordPress access when Brand Platform is unreachable:

- **Emergency tokens**: 30-day JWTs, generated per user
- **Backup codes**: 10 single-use codes, HMAC-verified
- **Auto-regeneration**: New credentials on password change or when ≤2 codes remain

Credentials managed at `/settings/emergency-access` and via `/api/auth/emergency-credentials`.

See [WordPress SSO](wordpress-sso.md) for full details.

## OIDC SSO (e.g. Pocket-ID)

SSO users authenticate through an OIDC provider, typically [Pocket-ID](https://github.com/pocket-id/pocket-id), a self-hosted OIDC provider. A **mandatory TOTP verification step** is enforced after OIDC — holding an SSO account alone never creates a session.

> Code identifiers for this feature (provider ID, routes, cookies, env vars, roles) keep the legacy `yunohost` prefix for compatibility.

### Pocket-ID OIDC Client Setup

Create an OIDC client in Pocket-ID (**OIDC Clients → Create**) with these values:

| Field | Value |
|---|---|
| **Name** | `Brand Platform` |
| **Client-Start-URL** | `https://your-brand-platform.com` |
| **Callback-URLs** | `https://your-brand-platform.com/api/auth/oauth2/callback/yunohost` |
| **Abmelde-Callback-URLs** | `https://your-brand-platform.com/login` |
| **Öffentlicher Client** | ❌ OFF |
| **PKCE** | ✅ ON |
| **Erfordert erneute Authentifizierung** | ❌ OFF |

> ⚠️ better-auth >=1.7 serves the callback at `/api/auth/callback/yunohost`; `next.config.mjs` rewrites the legacy `/api/auth/oauth2/callback/yunohost` URL (and `redirectURI` pins it), so the URL registered at the OIDC provider does not change.

After saving, Pocket-ID generates a **Client ID** and **Client Secret**. Add them to `.env`:

```env
YUNOHOST_OIDC_CLIENT_ID=<generated Client ID>
YUNOHOST_OIDC_CLIENT_SECRET=<generated Client Secret>
YUNOHOST_OIDC_DISCOVERY_URL=https://your-pocket-id.com/.well-known/openid-configuration
POCKET_ID_URL=https://your-pocket-id.com
POCKET_ID_API_KEY=<from Pocket-ID Settings → API Keys>
```

To allow users to log in, add them (or their group) under **OIDC Clients → Brand Platform → Allowed Users/Groups** in Pocket-ID.

### Auto-Login via `?auto_yunohost=1`

Appending `?auto_yunohost=1` to the login URL immediately triggers the OIDC SSO flow without showing the login form. This is used in two cases:

**YunoHost app portal** (if Pocket-ID is hosted on YunoHost) — when a user clicks the Brand Platform tile in their YunoHost dashboard, it opens:
```
https://brand.paws-ev.de/login?auto_yunohost=1
```
The login page detects the parameter and redirects directly to Pocket-ID SSO.

**Invitation emails** — invitation links for SSO users are sent as:
```
https://brand.paws-ev.de/login?auto_yunohost=1&invitation=<token>
```
The OIDC flow completes, then the invitation token is consumed automatically.

**Behaviour:**
- If the user already has an active session → skips SSO and goes directly to the destination
- If OIDC SSO is disabled in Platform Settings or an SSO error is present in the URL → falls through to the normal login form
- Trailing slash variant (`?auto_yunohost=1/`) is also handled (the YunoHost app portal, if used, appends a trailing slash)

### `YUNOHOST_OIDC_DISCOVERY_URL` vs `POCKET_ID_URL`

| Variable | Purpose |
|---|---|
| `YUNOHOST_OIDC_DISCOVERY_URL` | Standard OIDC discovery endpoint — used by better-auth for the login flow (fetches token/auth endpoints, JWKS) |
| `POCKET_ID_URL` | Pocket-ID admin REST API base URL — used by `pocketid-api.ts` to provision users automatically when sending invitations |

Both typically point to the same host with different paths.

### Flow Summary

```mermaid
flowchart TD
  A["User clicks 'Sign in with OIDC SSO'"]
  A --> OIDC["OIDC via Pocket-ID\n(PKCE, openid email profile)"]
  OIDC --> F["/api/auth/yunohost/finalize\n(recency check, rate limit, sign out OIDC)"]
  F --> Q{"twoFactorEnabled\n(DB lookup)"}
  Q -- yes --> BA["Branch A\nCreate pending session (5-min)\nRedirect to /auth/yunohost/2fa"]
  Q -- no --> BB["Branch B — JIT provisioning\nSet role=yunohost_setup\nRedirect to /settings/two-factor"]
  BA --> TOTP["/api/auth/yunohost/complete\nVerify TOTP code"]
  TOTP --> SESSION["Create better-auth session\nRedirect to /dashboard ✅"]
  BB --> SETUP["User scans QR, enters TOTP code\ncompleteYunohostSetup()"]
  SETUP --> BA
```

### Branch A — Returning user

1. Finalize route validates OIDC session recency (≤60 s), checks feature flag, signs out OIDC immediately
2. Inserts row into `yunohost_pending_sessions` (5-minute TTL), sets `__Host-yunohost_pending` cookie
3. User enters TOTP at `/auth/yunohost/2fa`
4. Complete route verifies code (replay prevention, ±1 period tolerance), creates session

### Branch B — First-time user (JIT provisioning)

1. Finalize JIT-provisions user via better-auth account linking, sets `role = yunohost_setup` on the **better-auth** user (the source of truth, synced to Payload each request; failure aborts the login). Privileged accounts (admin/sub-admin/creator) without 2FA are rejected with `yunohost_error=2fa_required`
2. Generates random setup password, links temporary credential account (needed for `twoFactor.enable`)
3. Sets `__Host-yunohost_setup_pw` (5-min) and `__Host-yunohost_2fa_setup` (1-hour) cookies
4. Redirects to `/settings/two-factor?setup_required=1`; middleware blocks all other routes while sentinel cookie is present
5. After TOTP setup, `completeYunohostSetup()` upgrades role → `viewer`, deletes temp account/session, clears all setup cookies
6. Triggers second OIDC login → Branch A

### Pocket-ID REST API

Used by `src/lib/pocketid-api.ts` to pre-create Pocket-ID (SSO) user accounts before invitation acceptance.

```typescript
// Authentication: X-API-KEY header (not Bearer)
// Base URL: process.env.POCKET_ID_URL

// Create user
POST /api/users
Body: { email, username, firstName, lastName, verified: true }
→ 201 { id: string, ... }

// Generate one-time access token (for invitation setup link)
POST /api/users/:id/one-time-access-token
Body: { ttl: 900 }  // 15 minutes
→ 200 { token: string }

// Health check
GET /api/health
→ 200
```

All three functions use exponential backoff (3 attempts, 100–400 ms) and throw `APIError` with structured logging on failure.

### `__Host-` Cookie Security

All OIDC SSO flow cookies use the `__Host-` prefix, which browsers enforce by requiring `Secure` + `Path=/` + no `Domain` on **every** `Set-Cookie` operation — including deletions.

> **`cookies.delete()` is broken for `__Host-` cookies.** Both `NextResponse.cookies.delete()` and `cookieStore.delete()` generate a `Set-Cookie` header without `Secure`, so browsers silently ignore the deletion.

Always expire `__Host-` cookies explicitly:

```typescript
// ✅ Correct — browser honours this
cookieStore.set('__Host-name', '', {
  httpOnly: true,
  secure: true,          // required for __Host- prefix
  sameSite: 'strict',
  path: '/',
  maxAge: 0,
})

// ❌ Wrong — deletion ignored in production
cookieStore.delete('__Host-name')
```

### Middleware Guard

`src/proxy.ts` redirects all navigation to `/settings/two-factor?setup_required=1` while `__Host-yunohost_2fa_setup` is present. Allowed paths during setup:

- `/settings/two-factor`
- `/api/auth/**`
- `/api/better-auth/**`

### Monitoring

`GET /api/yunohost-sso/status` (admin only) returns:
- OIDC config presence flags
- `activePendingSessionsCount`
- Recent `SsoAuditLog` events (`method: yunohost_oidc`)

## Environment Variables

```env
# Required
DATABASE_URI=postgresql://user:pass@localhost:5432/brandplatform
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=generate-with-openssl-rand-hex-32

# Frontend (for client-side)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# WordPress SSO (optional)
WORDPRESS_URL=http://wordpress.local
WORDPRESS_SSO_SECRET=shared-secret-with-wordpress
SSO_COOKIE_DOMAIN=.yourdomain.com

# OIDC SSO, e.g. Pocket-ID (optional — disables OIDC plugin if omitted)
YUNOHOST_OIDC_DISCOVERY_URL=https://pocket-id.yourdomain.com/.well-known/openid-configuration
YUNOHOST_OIDC_CLIENT_ID=brand-platform
YUNOHOST_OIDC_CLIENT_SECRET=your-pocket-id-client-secret

# Pocket-ID REST API (required for SSO invitations)
POCKET_ID_URL=https://pocket-id.yourdomain.com
POCKET_ID_API_KEY=your-pocket-id-api-key  # Admin API key from Pocket-ID /settings/admin/api-keys
```

Generate secrets:
```bash
openssl rand -hex 32
```

