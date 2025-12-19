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
          Redirect to localhost:3000/login?redirect=wordpress
                         │
                         ▼
               User authenticates with better-auth
                         │
                         ▼
               /api/auth/wordpress-token generates JWT
                         │
                         ▼
          Redirect to qupils.local/wp-login.php?sso_token=JWT
                         │
                         ▼
               WordPress plugin validates JWT
               Creates/updates WP user
               Sets WP auth cookies ✅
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
