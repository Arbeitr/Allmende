# Architecture Overview

## Authentication System Design

Brand Platform uses **better-auth** as the single source of truth for user authentication, with bridge systems for Payload CMS admin and WordPress SSO.

```mermaid
graph TD
  BA["better-auth<br/>(Single Source of Truth)<br/>user / session / account<br/>verification / twoFactor"]

  BA --> FE["Frontend<br/>localhost:3000<br/>useSession() direct<br/>2FA (TOTP + backup codes)"]
  BA --> PA["Payload Admin<br/>/admin<br/>Bridge API → cookie<br/>Admin only"]
  BA --> WP["WordPress<br/>qupils.local<br/>JWT Token → WP session<br/>Emergency access"]
```

## Data Flow

### 1. Frontend Authentication

```mermaid
sequenceDiagram
  participant User
  participant LoginPage as Login Page
  participant BA as better-auth API
  participant DB as PostgreSQL

  User->>LoginPage: Enter credentials
  LoginPage->>BA: signIn.email()
  BA->>DB: Verify password (scrypt)
  DB-->>BA: User record
  BA->>DB: Create session
  BA-->>LoginPage: Set httpOnly cookie
  LoginPage-->>User: Redirect to app ✅
```

### 2. Payload Admin Access

```mermaid
sequenceDiagram
  participant User
  participant Admin as /admin
  participant Bridge as /api/auth/payload-bridge
  participant Payload as Payload CMS
  participant DB as PostgreSQL

  User->>Admin: Navigate to /admin
  Admin->>Bridge: Check better-auth session
  Bridge->>DB: Sync user to Payload users collection
  Bridge->>Payload: Generate Payload JWT cookie
  Payload-->>User: Admin panel loads ✅
```

### 3. WordPress SSO

```mermaid
sequenceDiagram
  participant User
  participant WP as WordPress
  participant BP as /api/auth/wp-challenge
  participant BA as better-auth
  participant WPcb as WP Callback

  User->>WP: Click "Login with Brand Platform"
  WP->>BP: Signed challenge (HMAC-SHA256) + redirect
  BP->>BP: Validate signature + timestamp (5-min window)
  BP->>BA: Check user session (redirect to login if needed)
  BP->>BP: Check 2FA requirement (admin/creator roles)
  BP->>BP: Generate signed response JWT (60-sec expiry)
  BP->>WPcb: Redirect with JWT
  WPcb->>WPcb: Validate JWT
  WPcb->>WPcb: Create/update WP user + set auth cookies
  WPcb-->>User: Logged into WordPress ✅
```

### 4. Emergency Access (Brand Platform Offline)

```mermaid
flowchart TD
  BP_DOWN["Brand Platform Down"]
  BP_DOWN --> TOKEN["Emergency Token\n(30-day JWT)"]
  BP_DOWN --> CODE["Backup Code\n(10 single-use)"]

  TOKEN --> WP_TOKEN["WordPress validates\nJWT locally"]
  CODE --> WP_CODE["WordPress validates\nHMAC hash locally"]

  WP_TOKEN --> SESSION["Creates WP session ✅"]
  WP_CODE --> SESSION

  SESSION --> TELEMETRY["Sends telemetry to\n/api/wordpress-telemetry\n(when BP comes back online)"]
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
13. **Quotas**: Per-brand template count and storage limits enforced in `src/lib/quotas.ts`; invitation daily limit (`INVITATION_DAILY_LIMIT`) per admin user
14. **Activity Log**: All significant write operations recorded in `ActivityLog` collection; 180-day retention with probabilistic cleanup (no cron job required)

---

## Request Flow

Shows how a browser request travels through the stack.

```mermaid
flowchart LR
  Browser --> MW["Middleware\n(brand cookie inject)"]
  MW --> AR["App Router\n(Next.js)"]
  AR --> SC["Server Component\nor API Route"]
  SC --> PLA["Payload Local API"]
  PLA --> DB[(PostgreSQL)]
  DB --> PLA
  PLA --> SC
  SC --> AR
  AR --> Browser
```

**Middleware** (`src/middleware.ts`) rewrites the URL to include `?brand={slug}` if the user has a brand cookie set — without redirecting.

---

## Brand Data Model

```mermaid
graph TD
  B["Brand\n(accessLevel: public/unlisted/private)\n(members: User[])"]

  B --> CP[ColorPalettes]
  B --> TS[TypographySpecs]
  B --> LS[LogoSets]
  B --> IG[IconographyGuidelines]
  B --> IMG[ImageryGuidelines]
  B --> LY[LayoutSystems]
  B --> G[Guidelines]
  B --> CL[ComponentLibraries]
  B --> DA[DownloadableAssets]

  B --> T[Templates]
  T --> UC[UserCreations]
```

Brand sub-collections use `brandScopedRead` access control from `src/lib/access/brand-access.ts`, which resolves `getAccessibleBrandIds(user)` for query constraints.

---

## Invitation Workflow

```mermaid
sequenceDiagram
  participant Admin
  participant API as /api/invitations
  participant Quotas as checkInvitationRateLimit
  participant Email as Resend
  participant Invitee

  Admin->>API: POST /api/invitations {email, role, brand}
  API->>Quotas: Check daily limit (INVITATION_DAILY_LIMIT)
  Quotas-->>API: OK / 429
  API->>API: Generate 64-char hex token, expiresAt = now+7d
  API->>Email: Send invitation email (registration link + token)
  Email-->>Invitee: Email with /register?token=<hex>
  Invitee->>API: GET /api/invitations/validate?token=<hex>
  API-->>Invitee: {valid: true, email, role}
  Invitee->>API: POST /api/invitations/accept {token}
  API->>API: status = accepted, acceptedAt = now
  API-->>Invitee: {success: true}

  note over Admin,API: Admin can also revoke
  Admin->>API: POST /api/invitations/:id/revoke
  API->>API: status = revoked
```

---

## Rate Limiting & Quotas

```mermaid
graph LR
  subgraph "Rate Limiting (src/lib/rate-limiter.ts)"
    IP["IP Limiter\n10 req / 60 sec"]
    USER["User Lockout\n5 failures → 15 min lockout"]
    TEL["Telemetry Limiter\n60 req / 60 sec (per IP + per URL)"]
  end

  subgraph "Quotas (src/lib/quotas.ts)"
    QT["checkTemplateQuota\nbrand.maxTemplates"]
    QS["checkStorageQuota\nbrand.maxStorageMB"]
    QI["checkInvitationRateLimit\nINVITATION_DAILY_LIMIT (10/day)"]
  end

  AuthRoutes["Auth API Routes"] --> IP
  AuthRoutes --> USER
  TelRoutes["/api/wordpress-telemetry"] --> TEL
  TemplateHook["Templates beforeChange hook"] --> QT
  MediaHook["Media beforeChange hook"] --> QS
  InviteRoute["POST /api/invitations"] --> QI
```

---

## ActivityLog Flow

```mermaid
flowchart TD
  HOOKS["Payload afterChange / afterLogin hooks\n(across all collections)"]
  HOOKS --> AL["ActivityLog collection\n(action, collection, documentId, user, ipAddress)"]
  AL --> ADMIN["Admin reads via\n/dashboard or Payload admin panel"]
  AL --> CLEANUP["Probabilistic cleanup on read\n(expires entries older than ACTIVITY_LOG_RETENTION_DAYS = 180)"]
```

Entries are written for: `create`, `update`, `delete`, `login`, `logout`, `password_reset`, `invitation_sent`.
