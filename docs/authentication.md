# Authentication

Brand Platform uses [better-auth](https://www.better-auth.com/) for authentication with Admin, Two-Factor Authentication, and YunoHost OIDC plugins.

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
        input: false,  // When user must enable 2FA by
      },
      lastTwoFactorNag: {
        type: "number",
        required: false,
        input: false,  // Last 2FA nag dismissal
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

## Database Migration

After configuring better-auth, run the migration to create/update tables:

```bash
pnpm dlx @better-auth/cli migrate
```

This adds the required tables (`user`, `session`, `account`, `verification`) and plugin fields (`role`, `banned`, `banReason`, `banExpires`, `twoFactorSecret`, `twoFactorBackupCodes`, etc.).

## Environment Variables

```env
# Required
DATABASE_URI=postgresql://user:pass@localhost:5432/brandplatform
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=generate-with-openssl-rand-hex-32

# Frontend (for client-side)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# WordPress SSO (optional)
WORDPRESS_URL=http://qupils.local
WORDPRESS_SSO_SECRET=shared-secret-with-wordpress
SSO_JWT_SECRET=jwt-signing-secret
SSO_COOKIE_DOMAIN=.yourdomain.com

# YunoHost SSO via Pocket-ID (optional)
YUNOHOST_OIDC_DISCOVERY_URL=https://pocket-id.yourdomain.com/.well-known/openid-configuration
YUNOHOST_OIDC_CLIENT_ID=brand-platform
YUNOHOST_OIDC_CLIENT_SECRET=your-pocket-id-client-secret
```

Generate secrets:
```bash
openssl rand -hex 32
```

## YunoHost SSO via Pocket-ID (OIDC)

YunoHost uses [Pocket-ID](https://github.com/pocket-id/pocket-id) as a self-hosted OIDC provider. After a successful OIDC flow, Brand Platform enforces a **mandatory TOTP verification step** — OIDC identity alone is never enough to create a session.

### Plugin Registration

```typescript
// src/lib/auth.ts — plugins array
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
            disableImplicitSignUp: false,         // Allow JIT provisioning
            mapProfileToUser: () => ({ emailVerified: true }),
          },
        ],
      }),
    ]
  : []),
```

### Login Initiation (Client)

```typescript
// Trigger OIDC login — callbackURL is the finalize endpoint
await authClient.oauth2.link({
  providerId: 'yunohost',
  callbackURL: `${window.location.origin}/api/auth/yunohost/finalize`,
})
```

### Branch A: Returning user (2FA configured)

```
OIDC → /api/auth/yunohost/finalize → pending session → /auth/yunohost/2fa → /api/auth/yunohost/complete → session
```

- Finalize: validates recency (≤60s), rate-limits, revokes OIDC session, creates `yunohost_pending_sessions` record (5-min TTL)
- Complete: validates pending session, verifies TOTP (90-sec replay window), creates better-auth session, writes audit log

### Branch B: New user (JIT provisioning)

```
OIDC → /api/auth/yunohost/finalize → role=yunohost_setup → /settings/two-factor?setup_required=1 → completeYunohostSetup() → [Branch A]
```

- Finalize: sets `yunohost_setup` role, links temp credential account, sets `__Host-yunohost_2fa_setup` cookie
- Middleware enforces redirect to `/settings/two-factor` until cookie is cleared
- `completeYunohostSetup()` upgrades role → `viewer`, destroys temp session, clears cookies

### `yunohost_setup` Role

Temporary role that blocks all data collection access until TOTP is enrolled:

```typescript
// Any collection with sensitive data:
access: {
  read: ({ req: { user } }) => {
    if (user?.role === 'yunohost_setup') return false
    // ...normal access control
  }
}
```

### Admin Monitoring

`GET /api/yunohost-sso/status` (admin only) returns:
- OIDC configuration status (boolean flags, no secrets)
- Active pending session count
- Recent `sso-audit-log` events (method: `yunohost_oidc`)

See also `/dashboard/yunohost-sso` for the admin dashboard page.
