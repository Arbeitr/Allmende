# Architecture Overview

## Authentication System Design

Brand Platform uses **better-auth** as the single source of truth for user authentication, with bridge systems for Payload CMS admin and WordPress SSO.

```
                    ┌──────────────────────┐
                    │     better-auth      │
                    │  (Single Source of   │
                    │       Truth)         │
                    │                      │
                    │  Tables:             │
                    │  • user              │
                    │  • session           │
                    │  • account           │
                    │  • verification      │
                    │  • twoFactor         │
                    └──────────┬───────────┘
                               │
        ┌──────────────────────┼──────────────────────┐
        │                      │                      │
        ▼                      ▼                      ▼
┌───────────────┐      ┌───────────────┐      ┌───────────────┐
│   Frontend    │      │ Payload Admin │      │   WordPress   │
│ localhost:3000│      │    /admin     │      │ qupils.local  │
│               │      │               │      │               │
│  useSession() │      │ Bridge API    │      │  JWT Token    │
│   direct ✅   │      │  → cookie     │      │  → WP session │
│               │      │               │      │               │
│  2FA (TOTP)   │      │  Admin only   │      │  Emergency    │
│  Backup codes │      │               │      │  access (JWT  │
│               │      │               │      │  + backup)    │
└───────────────┘      └───────────────┘      └───────────────┘
```

## Data Flow

### 1. Frontend Authentication

```
User → Login Page → signIn.email() → better-auth API
                                          │
                                          ▼
                                    Creates session
                                    Sets cookie
                                          │
                                          ▼
                              useSession() returns user ✅
```

### 2. Payload Admin Access

```
User → /admin → Middleware checks better-auth session
                         │
                         ▼
               /api/auth/payload-bridge
                         │
                         ▼
               Sync user to Payload users collection
               Generate Payload JWT cookie
                         │
                         ▼
               Payload admin loads ✅
```

### 3. WordPress SSO

```
User → WordPress "Login with Brand Platform"
                         │
                         ▼
          WP sends signed challenge (HMAC-SHA256)
          Redirect to /api/auth/wp-challenge
                         │
                         ▼
               Validate challenge signature + timestamp (5 min)
               Check user session (redirect to login if needed)
               Check 2FA requirement (admin/creator roles)
                         │
                         ▼
               Generate signed response JWT (60-second expiry)
               Redirect to WordPress callback URL
                         │
                         ▼
               WordPress plugin validates JWT
               Creates/updates WP user
               Sets WP auth cookies ✅
```

### 4. Emergency Access (Brand Platform Offline)

```
Brand Platform down → WordPress uses emergency login
                         │
                ┌────────┴─────────┐
                │                  │
                ▼                  ▼
        Emergency Token     Backup Code
        (30-day JWT)        (10 single-use)
                │                  │
                ▼                  ▼
        WordPress validates    WordPress validates
        JWT locally            HMAC hash locally
                │                  │
                ▼                  ▼
        Creates WP session ✅
                │
                ▼
        Sends telemetry to /api/wordpress-telemetry
        (when Brand Platform comes back online)
```

## Database Schema

### better-auth Tables (PostgreSQL)

```sql
-- User table (primary user store)
CREATE TABLE "user" (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  emailVerified BOOLEAN DEFAULT FALSE,
  image TEXT,
  role TEXT DEFAULT 'viewer',        -- admin, creator, viewer
  banned BOOLEAN DEFAULT FALSE,
  banReason TEXT,
  banExpires TIMESTAMP,
  twoFactorEnforcedAt BIGINT,        -- When 2FA must be enabled
  lastTwoFactorNag BIGINT,           -- Last 2FA nag dismissal
  remainingBackupCodes INTEGER DEFAULT 10,  -- Synced from WP telemetry
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW()
);

-- Two-factor authentication table
CREATE TABLE "twoFactor" (
  id TEXT PRIMARY KEY,
  userId TEXT REFERENCES "user"(id),
  secret TEXT NOT NULL,               -- TOTP secret (encrypted)
  backupCodes TEXT NOT NULL,          -- JSON array of hashed codes
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW()
);

-- Session table
CREATE TABLE "session" (
  id TEXT PRIMARY KEY,
  userId TEXT REFERENCES "user"(id),
  token TEXT UNIQUE NOT NULL,
  expiresAt TIMESTAMP NOT NULL,
  ipAddress TEXT,
  userAgent TEXT,
  impersonatedBy TEXT,               -- For admin impersonation
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW()
);

-- Account table (OAuth providers, credentials)
CREATE TABLE "account" (
  id TEXT PRIMARY KEY,
  userId TEXT REFERENCES "user"(id),
  accountId TEXT NOT NULL,
  providerId TEXT NOT NULL,          -- 'credential', 'google', etc.
  accessToken TEXT,
  refreshToken TEXT,
  expiresAt TIMESTAMP,
  password TEXT,                     -- Hashed, for credential accounts
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW()
);

-- Verification table (email verification, password reset)
CREATE TABLE "verification" (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  expiresAt TIMESTAMP NOT NULL,
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW()
);
```

### Payload Users Collection (Mirror for Admin)

The Payload `users` collection is synced from better-auth for admin panel access:

```typescript
// src/collections/Users.ts
{
  slug: 'users',
  auth: true,
  fields: [
    { name: 'name', type: 'text' },
    { name: 'role', type: 'select', options: ['admin', 'creator', 'viewer'] },
    { name: 'betterAuthId', type: 'text', unique: true }, // Links to better-auth
  ]
}
```

## Role Mapping

| better-auth | Payload | WordPress | Capabilities |
|-------------|---------|-----------|--------------|
| `admin` | `admin` | `administrator` | Full access, user management, settings |
| `creator` | `creator` | `editor` | Create/edit templates, brands, assets |
| `viewer` | `viewer` | `subscriber` | View published content only |

## Security Considerations

1. **Session Storage**: better-auth sessions stored in PostgreSQL, not JWT
2. **Cookie Security**: `httpOnly`, `SameSite=Lax`, `Secure` in production
3. **JWT for SSO**: Single-use tokens with 60-second expiry
4. **Password Hashing**: scrypt algorithm (Node.js native)
5. **Role Enforcement**: Server-side checks on all protected routes
6. **2FA**: TOTP + backup codes via better-auth plugin; mandatory for admin/creator on SSO operations
7. **Emergency Access**: 30-day JWTs + 10 backup codes; auto-regenerated on password change
8. **Telemetry**: Zero-trust model — WordPress telemetry is advisory only, never modifies auth state
9. **Audit Logging**: Emergency login events tracked in SsoAuditLog (90-day TTL)
10. **Challenge-Response SSO**: HMAC-SHA256 signed challenges with 5-minute validity window
11. **Brand-Scoped Access**: Brands use `accessLevel` (public/unlisted/private) + `members` array; brand sub-collections (colors, typography, logos, etc.) use `brandScopedRead` from `src/lib/access/brand-access.ts`
12. **Rate Limiting**: Per-endpoint rate limiters (auth, telemetry, emergency credentials) via `rate-limiter-flexible` in `src/lib/rate-limiter.ts`
