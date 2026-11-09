# Architecture Overview

## Authentication System Design

Brand Platform uses **better-auth** as the single source of truth for user authentication, with bridge systems for Payload CMS admin, WordPress SSO, and OIDC single sign-on (e.g. Pocket-ID).

```mermaid
graph TD
  BA["better-auth<br/>(Single Source of Truth)<br/>user / session / account<br/>verification / twoFactor"]

  BA --> FE["Frontend<br/>localhost:3000<br/>useSession() direct<br/>2FA (TOTP + backup codes)"]
  BA --> PA["Payload Admin<br/>/admin<br/>Custom better-auth strategy<br/>Admin + Sub-Admin"]
  BA --> WP["WordPress<br/>wordpress.local<br/>JWT Token → WP session<br/>Emergency access"]
  BA --> YH["OIDC SSO (e.g. Pocket-ID)<br/>OIDC (genericOAuth)<br/>PKCE + TOTP gate<br/>JIT provisioning"]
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

  User->>Bridge: GET /api/auth/payload-bridge
  Bridge->>Bridge: Feature flag (wordpressSsoEnabled) + IP rate limit
  Bridge->>Bridge: better-auth session check (none → /login?redirect=/admin)
  Bridge->>Bridge: Role check (admin / sub-admin, else /?error=unauthorized)
  Bridge->>DB: Create/update user in Payload users collection
  Bridge-->>User: Redirect to /admin
  User->>Admin: Request /admin (better-auth session cookie)
  Admin->>Payload: Custom 'better-auth' strategy (Users.ts → authenticateWithBetterAuth)
  Payload->>DB: Validate better-auth session, resolve Payload user
  Payload-->>User: Admin panel loads ✅
```

No separate Payload JWT cookie is issued: every admin request is authenticated by the custom strategy in `src/collections/Users.ts`, which validates the better-auth session (`src/lib/payload-auth-strategy.ts`). Panel access requires `isSubAdminOrAbove`.

> **Known issues:** the bridge currently returns 403 when `wordpressSsoEnabled` is off, and its `mapRole()` stores `sub-admin` as `viewer` in the Payload users collection ([#159](https://github.com/Arbeitr/Brand-Platform/issues/159)).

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
  BP->>BP: Check 2FA requirement (admin / sub-admin / editor roles)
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

### 5. OIDC SSO (e.g. Pocket-ID)

Single sign-on uses a generic OIDC provider, typically Pocket-ID (a self-hosted OIDC provider, which may optionally be hosted on YunoHost). Brand Platform uses better-auth's `genericOAuth` plugin (PKCE-enabled) to authenticate SSO users. A mandatory TOTP gate is applied **after** OIDC validation — possession of an SSO account alone is never sufficient.

#### Branch A — Returning user (2FA already configured)

```mermaid
sequenceDiagram
  participant User
  participant BP as Brand Platform
  participant PID as Pocket-ID (OIDC)
  participant Finalize as /api/auth/yunohost/finalize
  participant TwoFA as /auth/yunohost/2fa
  participant Complete as /api/auth/yunohost/complete
  participant DB as PostgreSQL

  User->>BP: Click "Sign in with OIDC SSO"
  BP->>PID: OIDC Authorization (PKCE, openid email profile)
  PID-->>User: OIDC provider login UI
  User->>PID: Authenticate (SSO account credentials)
  PID->>Finalize: Redirect with auth code
  Finalize->>Finalize: Validate recency (≤60 sec session age)
  Finalize->>Finalize: Rate limit check (20 req/60s per IP)
  Finalize->>Finalize: Feature flag check (yunohostSsoEnabled)
  Finalize->>Finalize: Sign out OIDC session immediately
  Finalize->>DB: INSERT yunohost_pending_sessions (5-min TTL)
  Finalize->>Finalize: Write SsoAuditLog (stage: oidc_validated)
  Finalize-->>User: Set __Host-yunohost_pending cookie
  Finalize-->>User: Redirect to /auth/yunohost/2fa
  User->>TwoFA: Enter TOTP code
  TwoFA->>Complete: POST {code}
  Complete->>Complete: Validate pending session cookie (UUID format)
  Complete->>DB: Lookup pending session (expires_at > now)
  Complete->>Complete: Rate limit / lockout check (by userId)
  Complete->>Complete: TOTP replay check (90-sec in-memory window)
  Complete->>DB: Fetch encrypted TOTP secret from twoFactor table
  Complete->>Complete: symmetricDecrypt(secret, BETTER_AUTH_SECRET)
  Complete->>Complete: Verify TOTP (±1 period window)
  Complete->>DB: Create better-auth session
  Complete->>Complete: Sign session cookie (HMAC-SHA256)
  Complete->>DB: DELETE pending session
  Complete->>Complete: Write SsoAuditLog (stage: totp_verified)
  Complete-->>User: Set session cookie + redirect (/dashboard for admin/sub-admin, / otherwise)
```

#### Branch B — First-time SSO user (JIT provisioning, no 2FA yet)

```mermaid
sequenceDiagram
  participant User
  participant PID as Pocket-ID (OIDC)
  participant Finalize as /api/auth/yunohost/finalize
  participant Setup as /settings/two-factor
  participant Action as completeYunohostSetup()
  participant DB as PostgreSQL

  User->>PID: Authenticate (OIDC)
  PID->>Finalize: Redirect with auth code
  Finalize->>DB: JIT provision user (better-auth account linking)
  Finalize->>DB: Set role = yunohost_setup (blocks all data access)
  Finalize->>Finalize: Generate random setup password
  Finalize->>DB: Link temporary credential account (for twoFactor.enable)
  Finalize-->>User: Set __Host-yunohost_setup_pw (5-min) cookie
  Finalize-->>User: Set __Host-yunohost_2fa_setup (1-hour) sentinel cookie
  Finalize-->>User: Redirect to /settings/two-factor?setup_required=1
  note over User,Setup: Middleware enforces /settings/two-factor until cookie cleared
  User->>Setup: Scan QR code, enter TOTP code
  Setup->>DB: twoFactor.enable() (uses setup password from cookie)
  Setup->>Action: completeYunohostSetup()
  Action->>Action: Role guard (only yunohost_setup may call)
  Action->>DB: Upgrade role: yunohost_setup → viewer
  Action->>DB: Delete temporary credential account
  Action->>DB: Destroy temporary session
  Action->>Action: Clear setup cookies (__Host-yunohost_setup_pw, __Host-yunohost_2fa_setup,
  Action->>Action:   __Host-yunohost_pending, __Host-yunohost_invitation — all via .set() maxAge=0)
  Action-->>User: Redirect to OIDC SSO login (Branch A flow)
```

#### SSO Invitation Flow (Branch B with Pre-Provisioned PocketID Account)

When a user is invited via the admin dashboard with `isYunohostUser: true`, their PocketID account is pre-created before they first log in:

```mermaid
sequenceDiagram
  participant Admin
  participant API as POST /api/invitations
  participant PID as Pocket-ID REST API
  participant Invitee
  participant Login as /login
  participant Finalize as /api/auth/yunohost/finalize

  Admin->>API: POST {email, role, brand, isYunohostUser: true, firstName, lastName}
  API->>PID: POST /api/users {email, username, firstName, lastName, verified: true}
  Note over API,PID: Auth: X-API-KEY header (not Bearer)
  PID-->>API: 201 {id: pocketIdUserId}
  API->>PID: POST /api/users/:id/one-time-access-token {ttl: 900}
  PID-->>API: 200 {token: setupToken}
  API->>API: Store pocketIdUserId + pocketIdSetupToken in invitation
  API->>API: Send invitation email with /login?invitation=<token>
  Invitee->>Login: Open invitation link
  Login->>Login: setInvitationCookie() — validates token, sets __Host-yunohost_invitation (2-min)
  Invitee->>Login: Click "Sign in with OIDC SSO"
  Login->>PID: OIDC Authorization (redirects to Pocket-ID)
  PID-->>Invitee: Pre-filled login via one-time setup token
  PID->>Finalize: Redirect with auth code
  Finalize->>Finalize: Read + validate __Host-yunohost_invitation cookie
  Finalize->>Finalize: Mark invitation as accepted, apply brand membership
  Finalize->>Finalize: (continues as Branch B — first-time user)
```

If PocketID user creation fails (network error, API key invalid) after the built-in retries (3 attempts, exponential backoff in `src/lib/pocketid-api.ts`), the invitation is saved with status `failed`. A **Retry** button in the admin dashboard calls `POST /api/invitations/:id/retry`, which re-attempts PocketID provisioning and moves the invitation back to `pending` on success.

#### Security Invariants

| Property | Mechanism |
|----------|-----------|
| OIDC session destroyed immediately | `auth.api.signOut()` in finalize before any branch |
| 2FA always required | No session created without TOTP verification |
| Pending session expires | 5-minute TTL in `yunohost_pending_sessions` table |
| Replay prevention | 90-second in-memory per-user code cache |
| `yunohost_setup` role lockout | All collections reject this role until TOTP is configured |
| Recency check | Session must be ≤60 seconds old in finalize |
| Account linking | `trustedProviders: ['yunohost']` allows OIDC to attach to existing credential accounts |
| `__Host-` cookie deletion | All expirations use `.set('', { secure: true, maxAge: 0 })` — `.delete()` omits `Secure` and is silently ignored by browsers for `__Host-` prefix cookies |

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
  role TEXT DEFAULT 'viewer',        -- admin, sub-admin, creator, viewer, yunohost_setup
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
    { name: 'role', type: 'select', options: ['admin', 'sub-admin', 'creator', 'viewer', 'yunohost_setup'] },
    { name: 'betterAuthId', type: 'text', unique: true }, // Links to better-auth
  ]
}
```

### SSO Pending Sessions Table (Raw PostgreSQL)

Not a Payload collection — managed directly via `pg.Pool` in `src/lib/yunohost-pending-sessions.ts`:

```sql
-- Stores pending OIDC sessions awaiting TOTP verification (Branch A flow)
CREATE TABLE "yunohost_pending_sessions" (
  id          UUID PRIMARY KEY,
  user_id     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX "yunohost_pending_sessions_expires_at_idx"
  ON "yunohost_pending_sessions" ("expires_at");
-- Created by migration: 20260601_000000_yunohost_pending_sessions
```

## Role Mapping

| better-auth | Payload | WordPress | Capabilities |
|-------------|---------|-----------|--------------|
| `admin` | `admin` | `administrator` | Super-Admin: full access, user management, platform settings; bypasses brand checks |
| `sub-admin` | `sub-admin`* | `subscriber`** | Payload admin panel access; brand-scoped management (member brands only) |
| `creator` | `creator` | `editor` | Create/edit templates, brands, assets |
| `viewer` | `viewer` | `subscriber` | View published content only |
| `yunohost_setup` | `yunohost_setup` | _(never reaches WP)_ | Temporary — no data access; only 2FA setup allowed |

\* Currently stored as `viewer` in Payload users by the payload-bridge `mapRole()` (known issue).
\*\* The WordPress plugin's `map_role()` has no `sub-admin` entry and falls back to `subscriber` (known issue).

`yunohost_setup` is a transient role assigned to JIT-provisioned SSO users during their mandatory first-login 2FA enrollment. It is upgraded to `viewer` by `completeYunohostSetup()` after TOTP is configured.

## Security Considerations

1. **Session Storage**: better-auth sessions stored in PostgreSQL, not JWT
2. **Cookie Security**: `httpOnly`, `SameSite=Lax`, `Secure` in production
3. **JWT for SSO**: Single-use tokens with 60-second expiry
4. **Password Hashing**: scrypt algorithm (Node.js native)
5. **Role Enforcement**: Server-side checks on all protected routes
6. **2FA**: TOTP + backup codes via better-auth plugin; mandatory for admin/sub-admin on WordPress SSO
7. **Emergency Access**: 30-day JWTs + 10 backup codes; auto-regenerated on password change
8. **Telemetry**: Zero-trust model — WordPress telemetry is advisory only, never modifies auth state
9. **Audit Logging**: Emergency login events tracked in SsoAuditLog (90-day TTL); OIDC SSO logins tracked with `oidcSub` + `stage` fields
10. **Challenge-Response SSO**: HMAC-SHA256 signed challenges with 5-minute validity window
11. **`__Host-` Cookie Security**: All cookies with `__Host-` prefix require `Secure` on every `Set-Cookie` operation including deletion. `NextResponse.cookies.delete()` and `cookieStore.delete()` omit `Secure`, so browsers silently ignore them. Always use `.set('__Host-name', '', { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 0 })` to expire these cookies.
12. **Brand-Scoped Access**: Brands use `accessLevel` (public/unlisted/private) + `members` array; brand sub-collections use the helpers in `src/lib/access/brand-access.ts` (see [Brand Data Model](#brand-data-model))
13. **Rate Limiting**: Per-endpoint rate limiters (auth, telemetry, emergency credentials, yunohost-finalize) via `rate-limiter-flexible` in `src/lib/rate-limiter.ts`
14. **Quotas**: Per-brand template count and storage limits enforced in `src/lib/quotas.ts`; invitation daily limit (`INVITATION_DAILY_LIMIT`) per admin user
15. **Activity Log**: All significant write operations recorded in `ActivityLog` collection; 180-day retention with probabilistic cleanup on insert (no cron job required)
16. **OIDC SSO Gate**: OIDC session is revoked immediately after validation; no session survives without TOTP verification; `yunohost_setup` role blocks all data access during first-time 2FA enrollment; TOTP codes have 90-second in-memory replay prevention
17. **Media Filenames**: UUID v4 generated at upload time via `beforeOperation` hook; replaces original filename entirely to prevent sequential-ID enumeration of adjacent files
18. **Media File Serving**: Payload's native `/api/media/file/*` endpoint has no access control by default (`filesRequireAuthentication` is false). A custom route at `src/app/api/media/file/[...filename]/route.ts` intercepts all requests first, authenticates the caller, and re-validates via `payload.findByID({ overrideAccess: false })` (which runs `mediaRead`) before streaming file bytes. Anonymous users are restricted to files explicitly associated with a `public` or `unlisted` brand; unbranded files require authentication.

---

## Media File Serving

```mermaid
sequenceDiagram
  participant C as Client
  participant R as /api/media/file/[...filename]
  participant FS as Filesystem
  participant P as Payload Local API
  participant DB as PostgreSQL

  C->>R: GET /api/media/file/{filename}
  R->>R: Reject path traversal (../, absolute paths)
  R->>FS: existsSync(media/{filename})
  alt file not on disk
    R-->>C: 404 Not Found
  end
  R->>P: payload.auth({ headers })
  P-->>R: user | null
  opt no Payload user
    R->>R: Fallback: better-auth getSession() → resolve Payload user
  end
  R->>P: find where filename OR sizes.*.filename = {filename}<br/>(overrideAccess: true — locate doc regardless of visibility)
  P->>DB: SELECT media WHERE ...
  DB-->>P: mediaDoc | empty
  alt doc not found
    R-->>C: 404 Not Found
  end
  R->>P: findByID(id, overrideAccess: false, user)<br/>→ runs mediaRead access function
  Note over P,DB: mediaRead: admin → all<br/>authenticated → brand-scoped<br/>anonymous → public/unlisted brands only<br/>unbranded files → require auth
  alt access denied (null or Forbidden)
    R-->>C: 403 Forbidden
  end
  R->>FS: readFile(media/{filename})
  FS-->>R: Buffer
  R-->>C: 200 + Content-Type + Cache-Control: private, max-age=3600
```

Files are stored on local disk (`staticDir: 'media'`); no external storage adapter is configured.

**Resizing**: Next's built-in `/_next/image` optimizer is disabled because its internal fetch carries no cookies (private-brand media would 403) and it caches publicly. A custom loader (`src/lib/image-loader.ts`) instead requests `/api/media/file/{filename}?w=&q=75`; after the access check above, the route resizes PNG/JPEG/WebP with sharp and caches the variant at `.cache/media-variants/{filename}/{w}-75.{ext}` (`src/lib/media-variants.ts`). Filenames are UUIDs, so variants never go stale; the access check runs on every request, including cache hits. The cache is bounded by a probabilistic sweep (30-day expiry + `MEDIA_VARIANT_CACHE_MAX_MB`), the Media `afterDelete` hook, and `pnpm gc:media-variants`. In production it lives on the host at `/srv/brand-platform-cache`.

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

**Middleware** (`src/middleware.ts`):
- Rewrites the URL to include `?brand={slug}` if the user has a brand cookie set — without redirecting (skipped on `/brand`, which shows the full listing).
- `?clearBrand` deletes the brand cookie and redirects.
- While the `__Host-yunohost_2fa_setup` cookie is present, only `/settings/two-factor`, `/api/auth` and `/api/better-auth` are reachable.

i18n and auth redirects are not handled in middleware (see `src/i18n/request.ts` and the individual pages/routes).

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
  B --> MB[Moodboards]
  B --> M[Media]

  B --> T[Templates]
  T --> UC[UserCreations]
```

Read access per collection (helpers in `src/lib/access/brand-access.ts`, all resolving `getAccessibleBrandIds(req)` and caching in `req.context`):

| Read access | Collections |
|---|---|
| `assetScopedRead` (also hides `isPrivate` items from viewers/anonymous) | ColorPalettes, TypographySpecs, LogoSets, DownloadableAssets, IconographyGuidelines, ImageryGuidelines, LayoutSystems |
| `brandScopedRead` | ComponentLibraries, Moodboards |
| `brandScopedReadWithUnbranded` (also allows brandless items) | Guidelines |
| `mediaRead` | Media |
| Custom: published visible to all, unpublished to creator+/members | Templates |
| Custom: admin all, sub-admin own + member brands' templates, others own only | UserCreations |
| Admin only | Invitations, ActivityLog, SsoAuditLog |

Writes use `brandScopedWriteAccess` paired with the `enforceBrandMembership` `beforeChange` hook.

---

## Invitation Workflow

Two invitation paths exist depending on the `isYunohostUser` flag.

### Email/Password Invitation

```mermaid
sequenceDiagram
  participant Admin
  participant API as /api/invitations
  participant Quotas as checkInvitationRateLimit
  participant Email as Resend
  participant Invitee

  Admin->>API: POST /api/invitations {email, role, brand, isYunohostUser: false}
  API->>Quotas: Invitations beforeChange hook → check daily limit (INVITATION_DAILY_LIMIT)
  Quotas-->>API: OK / error
  API->>API: Generate 64-char hex token, expiresAt = now+7d
  API->>Email: Send invitation email with /register?token=<hex>
  Email-->>Invitee: Registration link
  Invitee->>API: GET /api/invitations/validate?token=<hex>
  API-->>Invitee: {valid: true, email, role}
  Invitee->>API: POST /api/invitations/accept {token}
  API->>API: status = accepted, acceptedAt = now
  API-->>Invitee: {success: true}

  note over Admin,API: Admin can resend or revoke at any time
  Admin->>API: POST /api/invitations/:id/resend
  API->>API: New token + expiry, email re-sent
  Admin->>API: POST /api/invitations/:id/revoke
  API->>API: status = revoked
```

### SSO Invitation (PocketID Pre-Provisioning)

When `isYunohostUser: true`, the admin must also supply `firstName` and `lastName`. The platform pre-creates the user's PocketID account so they can authenticate via OIDC immediately.

```mermaid
sequenceDiagram
  participant Admin
  participant API as /api/invitations
  participant PID as Pocket-ID REST API
  participant Email as Resend
  participant Invitee
  participant Login as /login

  Admin->>API: POST {email, role, brand, isYunohostUser: true, firstName, lastName}
  API->>PID: POST /api/users {email, username, firstName, lastName, verified: true}
  Note over API,PID: Auth: X-API-KEY: <POCKET_ID_API_KEY>
  PID-->>API: 201 {id: pocketIdUserId}
  API->>PID: POST /api/users/:id/one-time-access-token {ttl: 900}
  PID-->>API: 200 {token: setupToken}
  API->>API: Store pocketIdUserId + pocketIdSetupToken in invitation record
  API->>Email: Send invitation email with /login?invitation=<token>
  Email-->>Invitee: SSO setup link
  Invitee->>Login: Click link → setInvitationCookie() stores token in __Host-yunohost_invitation
  Invitee->>Login: Click "Sign in with OIDC SSO" → OIDC flow → Branch B
  Note over Invitee,Login: See SSO Invitation Flow diagram in §5 OIDC SSO
```

If PocketID provisioning fails, the invitation is saved with `status: failed`. The admin can re-trigger provisioning via **Retry** (`POST /api/invitations/:id/retry`), which runs the same PocketID API calls (with exponential backoff) and resets the status to `pending` on success.

---

## Rate Limiting & Quotas

```mermaid
graph LR
  subgraph "Rate Limiting (src/lib/rate-limiter.ts)"
    IP["IP Limiter\n10 req / 60 sec"]
    USER["User Lockout\n5 failures → 15 min lockout"]
    TEL["Telemetry Limiter\n60 req / 60 sec (per IP + per URL)"]
    YHF["OIDC SSO Finalize\n20 req / 60 sec (per IP)"]
  end

  subgraph "Quotas (src/lib/quotas.ts)"
    QT["checkTemplateQuota\nbrand.maxTemplates"]
    QS["checkStorageQuota\nbrand.maxStorageMB"]
    QI["checkInvitationRateLimit\nINVITATION_DAILY_LIMIT (10/day)"]
  end

  AuthRoutes["Auth API Routes"] --> IP
  AuthRoutes --> USER
  TelRoutes["/api/wordpress-telemetry"] --> TEL
  YHRoutes["/api/auth/yunohost/finalize"] --> YHF
  TemplateHook["Templates beforeChange hook"] --> QT
  MediaHook["Media beforeChange hook"] --> QS
  InviteHook["Invitations beforeChange hook"] --> QI
```

---

## ActivityLog Flow

```mermaid
flowchart TD
  HOOKS["Payload afterChange / afterLogin hooks\n(across all collections)"]
  HOOKS --> AL["ActivityLog collection\n(action, collection, documentId, user, ipAddress)"]
  AL --> ADMIN["Admin reads via\n/dashboard or Payload admin panel"]
  AL --> CLEANUP["Probabilistic cleanup on ~2% of inserts\n(separate transaction; deletes entries older than ACTIVITY_LOG_RETENTION_DAYS = 180)"]
```

Action values: `create`, `update`, `delete`, `publish`, `login`, `invitation_sent`, `invitation_accepted`, `invitation_failed`, `invitation_retry_failed`, `invitation_retry_success`.

`SsoAuditLog` (emergency logins + OIDC SSO, fields `method`, `oidcSub`, `stage`, `success`) uses the same cleanup pattern with `AUDIT_LOG_RETENTION_DAYS` (default 90).

---

## Feature Flags (PlatformSettings)

A singleton `PlatformSettings` global (`src/globals/PlatformSettings.ts`) stores runtime feature toggles. Only admins can read or update it via the Payload admin panel under the **System** group.

| Flag | Default | Effect when disabled |
|------|---------|----------------------|
| `wordpressSsoEnabled` | `true` | All WordPress SSO API endpoints return 403; WP SSO dashboard card hidden |
| `templateBuilderEnabled` | `true` | Template Builder and My Creations routes redirect to home page |
| `yunohostSsoEnabled` | `false` | OIDC SSO login disabled; requires `YUNOHOST_OIDC_*` env vars when enabled |

Non-flag fields (whitelabel/branding):

| Field | Purpose |
|------|---------|
| `featuredBrand` | Brand highlighted on the start page |
| `platformName` | Display name (empty → "Brand Platform") |
| `platformLogo` | Upload relation to Media |
| `footerSettings` | Group: `copyrightText`, `imprintContent`, `privacyPolicyUrl`, `footerLinks` |

```typescript
// Read in a server component or API route (cached; system-level read, not user-scoped)
import { getPlatformSettings, resolveSettings } from '@/lib/platform-settings'

const { templateBuilderEnabled } = resolveSettings(await getPlatformSettings())

if (!templateBuilderEnabled) {
  redirect('/')
}
```

`getPlatformSettings()` wraps `findGlobal` in `unstable_cache` (tag `platform-settings`, busted via `revalidatePlatformSettings()`); `resolveSettings()` applies safe defaults when the global hasn't been saved yet. The client-side `PlatformSettingsProvider` (`src/components/PlatformSettingsProvider.tsx`) receives the resolved settings from the root layout and exposes them via `usePlatformSettings()`.

---

## Content Visibility & Access Control

Content visibility is enforced in three independent layers. All three must pass for content to be visible.

### Layer 1 — Brand `accessLevel`

Controls whether the brand itself is accessible at all.

| Value | Who can access |
|---|---|
| `public` | Everyone, including anonymous |
| `unlisted` | Authenticated users via access control; anonymous users and viewers via direct URL only (`getBrandBySlug` fallback in `src/lib/utils/get-brand-by-slug.ts`). Not listed in brand directory or REST API for anonymous users |
| `private` | Only `members` array + admins; anonymous → 404 |

### Layer 2 — Item `isPrivate` flag

Four asset collections (ColorPalettes, TypographySpecs, LogoSets, DownloadableAssets) have an `isPrivate: boolean` checkbox. When set, the item is hidden from non-internal users even on public brands.

Enforced by `assetScopedRead` in `src/lib/access/brand-access.ts`. Internal = `isCreatorOrAbove` (`admin`, `sub-admin`, `creator`).

### Layer 3 — Brand `pageVisibility` flags

Four checkboxes on the brand doc gate specific portal sections from anonymous visitors. Authenticated users (any role) are always allowed through.

| Flag | Effect when `true` |
|---|---|
| `identityPrivate` | `/brand/[slug]/identity` → redirect to `/login?redirect=...` |
| `voicePrivate` | `/brand/[slug]/voice` → redirect to `/login?redirect=...` |
| `accessibilityPrivate` | `/brand/[slug]/accessibility` → redirect to `/login?redirect=...` |
| `governancePrivate` | Governance section + nav card hidden on hub page |

### Anonymous User Decision Tree

```mermaid
flowchart TD
    REQ["Request (anonymous)"]
    BRAND_AC{Brand accessLevel?}
    PRIVATE_BRAND["404 Not Found"]
    ITEM_PRIV{"isPrivate or\npageVisibility flag?"}
    REDIRECT["Redirect → /login?redirect=..."]
    VISIBLE["Content visible ✅"]

    REQ --> BRAND_AC
    BRAND_AC -->|private| PRIVATE_BRAND
    BRAND_AC -->|public / unlisted| ITEM_PRIV
    ITEM_PRIV -->|flag set| REDIRECT
    ITEM_PRIV -->|not set| VISIBLE
```

### Role/Visibility Matrix

| Role | Sees `isPrivate: true` items | Sees `pageVisibility`-gated pages |
|---|---|---|
| `admin` | ✅ | ✅ |
| `sub-admin` | ✅ | ✅ |
| `creator` | ✅ | ✅ |
| `viewer` | ❌ | ✅ (authenticated) |
| anonymous | ❌ | ❌ (→ `/login`) |

### Defense-in-Depth

All brand portal Server Components pass `user` + `overrideAccess: false` to every `payload.find()` call, **plus** an explicit `isPrivate: { not_equals: true }` WHERE clause when the user is not internal. This means collection-level access control and page-level filtering both independently enforce the same policy — a misconfiguration in one layer does not expose data.

---

## Other Subsystems

| Subsystem | Key paths | Details |
|---|---|---|
| Search | `@payloadcms/plugin-search` in `src/payload.config.ts` (color-palettes, templates, logo-sets, typography-specs, guidelines, downloadable-assets, iconography-guidelines, imagery-guidelines, layout-systems) | [api-reference.md](api-reference.md) |
| Offline / PWA | Serwist (`src/app/sw.ts`), IndexedDB in `src/lib/offline/`, `/api/offline-bundle` | [offline-mode.md](offline-mode.md) |
| Template builder | Fabric.js canvas, `/api/v1/templates/[id]/publish`, `/api/v1/templates/[id]/generate-preview` | [template-system.md](template-system.md) |
| Brand export / import | `src/lib/brand-export.ts`, `src/lib/brand-import.ts`, `/api/brands/[id]/export` + `import` (ZIP) | [api-reference.md](api-reference.md) |
| User data export | `/api/auth/data-export` | [api-reference.md](api-reference.md) |

