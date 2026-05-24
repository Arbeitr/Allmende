# API Reference

Authentication, SSO, templates, offline, and platform API endpoints.

## Base URL

- Development: `http://localhost:3000`
- Production: `https://brand.yourdomain.com`

## Authentication Endpoints (better-auth)

All auth endpoints are handled by better-auth at `/api/auth/[...all]`.

### Sign Up

**`POST /api/auth/sign-up/email`**

Create a new user account.

```typescript
// Request
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securePassword123"
}

// Response 200
{
  "user": {
    "id": "clx...",
    "name": "John Doe",
    "email": "john@example.com",
    "emailVerified": false,
    "role": "viewer",
    "createdAt": "2024-01-01T00:00:00.000Z"
  },
  "session": {
    "id": "ses_...",
    "userId": "clx...",
    "expiresAt": "2024-01-08T00:00:00.000Z"
  }
}

// Response 400
{
  "error": {
    "message": "Email already exists",
    "code": "EMAIL_EXISTS"
  }
}
```

### Sign In

**`POST /api/auth/sign-in/email`**

Authenticate with email and password.

```typescript
// Request
{
  "email": "john@example.com",
  "password": "securePassword123",
  "rememberMe": true
}

// Response 200
{
  "user": { ... },
  "session": { ... }
}

// Response 401
{
  "error": {
    "message": "Invalid credentials",
    "code": "INVALID_CREDENTIALS"
  }
}
```

### Sign Out

**`POST /api/auth/sign-out`**

End the current session.

```typescript
// Request (no body, uses session cookie)

// Response 200
{ "success": true }
```

### Get Session

**`GET /api/auth/get-session`**

Get current authenticated user.

```typescript
// Response 200 (authenticated)
{
  "user": {
    "id": "clx...",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "admin",
    "emailVerified": true
  },
  "session": {
    "id": "ses_...",
    "expiresAt": "2024-01-08T00:00:00.000Z"
  }
}

// Response 200 (not authenticated)
null
```

---

## Admin Endpoints

All admin endpoints require `role: "admin"`.

### List Users

**`GET /api/auth/admin/list-users`**

```typescript
// Query parameters
?limit=10
&offset=0
&sortBy=createdAt
&sortDirection=desc
&searchField=email
&searchValue=john
&searchOperator=contains
&filterField=role
&filterValue=admin
&filterOperator=eq

// Response 200
{
  "users": [
    {
      "id": "clx...",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "admin",
      "banned": false,
      "createdAt": "2024-01-01T00:00:00.000Z"
    }
  ],
  "total": 42,
  "limit": 10,
  "offset": 0
}
```

### Create User

**`POST /api/auth/admin/create-user`**

```typescript
// Request
{
  "name": "Jane Smith",
  "email": "jane@example.com",
  "password": "tempPassword123",
  "role": "creator"
}

// Response 200
{
  "user": {
    "id": "clx...",
    "name": "Jane Smith",
    "email": "jane@example.com",
    "role": "creator"
  }
}
```

### Set Role

**`POST /api/auth/admin/set-role`**

```typescript
// Request
{
  "userId": "clx...",
  "role": "admin"
}

// Response 200
{
  "user": { ... }
}
```

### Ban User

**`POST /api/auth/admin/ban-user`**

```typescript
// Request
{
  "userId": "clx...",
  "banReason": "Violation of terms",
  "banExpiresIn": 604800  // 7 days in seconds (optional)
}

// Response 200
{
  "user": {
    "banned": true,
    "banReason": "Violation of terms",
    "banExpires": "2024-01-08T00:00:00.000Z"
  }
}
```

### Unban User

**`POST /api/auth/admin/unban-user`**

```typescript
// Request
{
  "userId": "clx..."
}

// Response 200
{
  "user": {
    "banned": false,
    "banReason": null,
    "banExpires": null
  }
}
```

### Remove User

**`POST /api/auth/admin/remove-user`**

```typescript
// Request
{
  "userId": "clx..."
}

// Response 200
{
  "success": true
}
```

### Impersonate User

**`POST /api/auth/admin/impersonate-user`**

Create a session as another user (for debugging).

```typescript
// Request
{
  "userId": "clx..."
}

// Response 200
{
  "session": { ... }  // Session as impersonated user
}
```

### Stop Impersonating

**`POST /api/auth/admin/stop-impersonating`**

Return to admin account.

```typescript
// Request (no body)

// Response 200
{
  "session": { ... }  // Session as original admin
}
```

---

## Bridge Endpoints

### Payload Bridge

**`GET /api/auth/payload-bridge`**

Create a Payload CMS session from better-auth session and redirect to admin panel. Requires `admin` role.

```typescript
// Request (no body, uses better-auth session cookie)

// Response 302 → /admin (success, sets payload-token cookie)
// Response 302 → /login (not authenticated)
// Response 302 → /error (not admin)
```

### WordPress Token

**`POST /api/auth/wordpress-token`**

Generate JWT for WordPress SSO. Requires 2FA for admin/creator roles. Rate limited. Auto-regenerates backup codes if ≤2 remaining.

```typescript
// Request (no body, uses better-auth session cookie)

// Response 200
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "redirectUrl": "http://wordpress.local/wp-login.php?sso_token=eyJ..."
}

// Response 401 (not authenticated)
// Response 403 (2FA required)
// Response 429 (rate limited)
```

**JWT Payload:**
```json
{
  "sub": "clx...",
  "email": "john@example.com",
  "name": "John Doe",
  "role": "admin",
  "jti": "unique-id",
  "iat": 1703001600,
  "exp": 1703001660
}
```

### WordPress Challenge

**`GET /api/auth/wp-challenge`**

SSO login entry point. WordPress redirects users here with a signed challenge.

```typescript
// Query Parameters
?nonce=abc123&timestamp=1703001600000&callback=https://wp.example.com/sso&signature=hex...

// If authenticated: 302 → callback URL with sso_response JWT
// If not authenticated: 302 → /login with challenge params
```

**`POST /api/auth/wp-challenge`**

Generate SSO response token after user authenticates. Requires 2FA for admin/creator.

```typescript
// Request
{
  "nonce": "abc123",
  "timestamp": 1703001600000,
  "callback": "https://wp.example.com/sso",
  "signature": "hex..."
}

// Response 200
{
  "success": true,
  "redirectUrl": "https://wp.example.com/sso?sso_response=eyJ..."
}

// Response 401 (invalid challenge)
// Response 403 (2FA required)
```

Challenge validity: 5 minutes. Response token validity: 60 seconds.

### Emergency Credentials

**`POST /api/auth/emergency-credentials`**

Generate emergency access credentials for offline WordPress access. Rate limited.

```typescript
// Request (no body, uses better-auth session cookie)

// Response 200
{
  "success": true,
  "token": "eyJ...",                    // 30-day JWT
  "expiresAt": "2024-02-01T00:00:00.000Z",
  "backupCodes": ["ABC123", ...],        // 10 codes
  "backupCodesFormatted": "...",          // Display format
  "backupCodesDownload": "..."            // Text file content
}

// Response 401 (not authenticated)
// Response 429 (rate limited)
```

Credentials shown once and never stored in plain text. Syncs hashes to WordPress and invalidates previous credentials.

### Data Export

**`GET /api/auth/data-export`**

Export all personal data as a JSON file. Implements GDPR Article 20 (Right to Data Portability). Requires better-auth session.

```typescript
// Response 200 (Content-Disposition: attachment; filename="brand-platform-data-export-{userId}.json")
{
  "exportedAt": "2026-04-29T12:00:00.000Z",
  "user": {
    "id": "clx...",
    "email": "john@example.com",
    "name": "John Doe",
    "role": "creator",
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-06-01T00:00:00.000Z"
  },
  "userCreations": [
    { "id": 1, "name": "My Design", "status": "draft", "createdAt": "...", "updatedAt": "..." }
  ],
  "ssoAuditLogs": [
    { "id": 1, "method": "emergency_token", "success": true, "ipAddress": "...", "createdAt": "..." }
  ]
}

// Response 401 (not authenticated)
```

---

## Health & Monitoring Endpoints

### Health Check

**`GET /api/health`**

Public health check for external services (WordPress) to verify platform availability.

```typescript
// Response 200
{
  "status": "ok",
  "timestamp": 1703001600000,
  "version": "1.0.0"
}
```

CORS-enabled for `WORDPRESS_URL`. Cache: `no-store, no-cache`.

### WordPress SSO Status

**`GET /api/wordpress-sso/status`**

Admin dashboard endpoint returning aggregated WordPress SSO status.

Requires: `admin` role via better-auth session.

```typescript
// Response 200
{
  "connection": {
    "reachable": true,
    "latencyMs": 42,
    "pluginVersion": "1.0.0",
    "wpVersion": "6.5",
    "ssoUsersCount": 15,
    "remainingBackupCodes": 8,
    "activeEmergencyTokens": 2,
    "emergencyAccessEnabled": true,
    "telemetryEnabled": true
  },
  "config": {
    "wordpressUrl": "https://wp.example.com",
    "ssoSecretConfigured": true,
    "emergencyTokenDays": 30,
    "backupCodeCount": 10
  },
  "userCount": 25,
  "recentEvents": [...]  // Audit log entries
}

// Response 401 (not authenticated)
// Response 403 (not admin)
```

Pings WordPress at `/wp-json/brand-platform-sso/v1/health` with HMAC-SHA256 signature.

### WordPress Telemetry

**`POST /api/wordpress-telemetry`**

Receives advisory telemetry from WordPress about emergency login events. Zero-trust model: logs only, never modifies auth state.

Authentication: HMAC-SHA256 signature (`X-SSO-Signature` header) + timestamp validation (5-minute window).

```typescript
// Request Headers
X-SSO-Signature: hex...
X-SSO-Timestamp: 1703001600000

// Request Body
{
  "events": [
    {
      "email": "john@example.com",
      "method": "emergency_token",  // or "backup_code"
      "success": true,
      "ip_address": "192.168.1.1",
      "user_agent": "Mozilla/5.0...",
      "timestamp": 1703001600000
    }
  ],
  "wordpress_url": "https://wp.example.com"
}

// Response 200
{
  "success": true,
  "processed": 1,
  "alerts_sent": 0,
  "tokens_rotated": false
}

// Response 401 (invalid signature/timestamp)
// Response 403 (URL mismatch)
// Response 429 (rate limited)
```

Alerts admin on successful emergency logins and suspicious activity (≥3 failed attempts). Proactively rotates credentials on suspicious activity.

---

## Template Endpoints

### Create Template

**`POST /api/v1/templates`**

Create a new template. Requires Payload auth, `admin` or `creator` role.

```typescript
// Request
{
  "name": "Brand Flyer",
  "description": "A4 flyer template",
  "category": "print",
  "brandId": 1,
  "format": "a4",
  "formatType": "portrait",
  "tags": ["flyer", "print"],
  "canvasData": { ... }
}

// Response 201
{
  "id": 1,
  "name": "Brand Flyer",
  "status": "draft",
  "editableElements": [],
  "lockedElements": [],
  ...
}

// Response 401 (unauthorized)
// Response 403 (forbidden)
```

### Get Template

**`GET /api/v1/templates/:id`**

Fetch template by ID. Requires Payload auth.

```typescript
// Response 200 (depth=2)
{
  "id": 1,
  "name": "Brand Flyer",
  "status": "published",
  "canvasData": { ... },
  "brand": { ... },
  ...
}

// Response 404 (not found)
```

### Update Template

**`PATCH /api/v1/templates/:id`**

Update template fields. Requires `admin` or `creator` role.

```typescript
// Request (all fields optional)
{
  "name": "Updated Name",
  "canvasData": { ... },
  "status": "published"
}

// Response 200 (updated template)
// Response 403 (forbidden)
// Response 404 (not found)
```

### Delete Template

**`DELETE /api/v1/templates/:id`**

Delete template. Requires `admin` role.

```typescript
// Response 200
{ "success": true }

// Response 403 (forbidden)
// Response 404 (not found)
```

### Publish Template

**`POST /api/v1/templates/:id/publish`**

Publish a template. Requires `admin` or `creator` role. Template must have canvasData.

```typescript
// Response 200 (template with status: "published")
// Response 400 (no canvas data)
// Response 404 (not found)
```

### Generate Preview

**`POST /api/v1/templates/:id/generate-preview`**

Server-side preview generation. **Currently returns 501** — native module dependencies prevent server-side implementation. Use the template builder client-side preview instead.

---

## Invitation Endpoints

### List Invitations

**`GET /api/invitations`**

List all invitations. Requires `admin` role.

```typescript
// Response 200
{
  "docs": [
    {
      "id": 1,
      "email": "jane@example.com",
      "role": "creator",
      "status": "pending",
      "expiresAt": "2026-05-06T00:00:00.000Z",
      "invitedBy": { "id": 1, "email": "admin@example.com" },
      "brand": { "id": 2, "name": "Acme Corp" }
    }
  ],
  "totalDocs": 1
}
```

### Create Invitation

**`POST /api/invitations`**

Create and email an invitation. Requires `admin` role. Enforces daily limit (`INVITATION_DAILY_LIMIT`, default: 10 per user per day).

```typescript
// Request
{
  "email": "jane@example.com",
  "role": "creator",   // optional, defaults to "viewer"
  "brand": 2          // optional brand ID
}

// Response 201
{ "doc": { "id": 1, "email": "...", "status": "pending", "expiresAt": "...", ... } }

// Response 400 (email already registered or invitation already pending)
// Response 429 (daily limit exceeded)
```

### Validate Invitation Token

**`GET /api/invitations/validate?token=<hex>`**

Pre-validate an invitation token before showing the registration form. Public endpoint — no auth required.

```typescript
// Response 200
{
  "valid": true,
  "email": "jane@example.com",
  "role": "creator"
}

// Response 400 (expired, revoked, already accepted, or token not found)
```

### Accept Invitation

**`POST /api/invitations/accept`**

Mark an invitation as accepted after the invitee has registered. Public endpoint (token-based auth).

```typescript
// Request
{ "token": "64-char-hex" }

// Response 200
{ "success": true }

// Response 400 (invalid token or already accepted)
```

### Resend Invitation

**`POST /api/invitations/:id/resend`**

Resend the invitation email and refresh the 7-day expiry window. Requires `admin` role.

```typescript
// Response 200
{ "doc": { ... } }  // Updated invitation document

// Response 404 (not found)
```

### Revoke Invitation

**`POST /api/invitations/:id/revoke`**

Revoke a pending invitation. The audit record is kept. Requires `admin` role.

```typescript
// Response 200
{ "doc": { "status": "revoked", ... } }

// Response 404 (not found)
```

**Invitation status lifecycle:** `pending` → `accepted` | `revoked` | `expired`

---

## Brand Endpoints

### List Brands

**`GET /api/brands`**

List all brand names and IDs for admin dropdowns (e.g., invitation form). Requires `admin` role.

```typescript
// Response 200
[
  { "id": 1, "name": "Acme Corp" },
  { "id": 2, "name": "Example Brand" }
]
```

**`GET /api/brands/:id/assets`**

Get all assets for a brand. Requires Payload auth.

```typescript
// Response 200
{
  "colorPalettes": [...],    // depth=1, limit=100
  "typographySpecs": [...],  // depth=1, limit=100
  "logoSets": [...]           // depth=2, limit=100
}

// Response 401 (unauthorized)
```

---

## User Creation Endpoints

### Create User Creation

**`POST /api/user-creations`**

Save a new user creation. Requires Payload auth. `createdBy` auto-populated from session.

```typescript
// Request
{
  "name": "My Design",
  "template": 1,
  "canvasData": { ... },
  "status": "draft"  // optional, defaults to "draft"
}

// Response 201
{ "doc": { ... } }

// Response 401 (unauthorized)
```

### List User Creations

**`GET /api/user-creations`**

Get all creations for the authenticated user. Requires Payload auth.

```typescript
// Response 200 (sorted by -createdAt, depth=1)
[
  {
    "id": 1,
    "name": "My Design",
    "template": { ... },
    "status": "draft",
    "createdBy": { ... },
    ...
  }
]

// Response 401 (unauthorized)
```

---

## Offline Endpoints

### Offline Bundle

**`GET /api/offline-bundle`**

Returns denormalized bundle of all brand-related data for offline caching (PWA). Public endpoint.

```typescript
// Query Parameters
?brand=my-brand-slug  // required

// Response 200
{
  "brand": { ... },
  "colorPalettes": [...],
  "typographySpecs": [...],
  "logoSets": [...],
  "imageryGuidelines": [...],
  "iconographyGuidelines": [...],
  "layoutSystems": [...],
  "guidelines": [...],          // Public visibility only
  "mediaManifest": ["..."],     // Array of media URLs
  "version": "hash...",
  "generatedAt": "2024-01-01T00:00:00.000Z"
}

// Response 400 (missing brand slug)
// Response 404 (brand not found)
```

Cache: `public, max-age=3600, stale-while-revalidate=86400`.

---

## Error Responses

All endpoints return errors in this format:

```typescript
{
  "error": {
    "message": "Human readable message",
    "code": "ERROR_CODE",
    "status": 400
  }
}
```

### Common Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `UNAUTHORIZED` | 401 | No valid session |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `VALIDATION_ERROR` | 400 | Invalid request data |
| `EMAIL_EXISTS` | 400 | Email already registered |
| `INVALID_CREDENTIALS` | 401 | Wrong email/password |
| `USER_BANNED` | 403 | User account is banned |
| `EMAIL_NOT_VERIFIED` | 403 | Email verification required |

---

## Rate Limiting

| Endpoint | Limit |
|----------|-------|
| Sign in | 10 requests/minute per IP (5 failures = 15-min lockout) |
| Sign up | 10 requests/minute per IP |
| Password reset | Per-IP rate limited |
| Admin operations | better-auth built-in |
| WordPress telemetry | 60 requests/minute per IP |
| WordPress telemetry | 60 requests/minute per source WordPress URL |
| WordPress token | Per-user rate limit |
| Emergency credentials | Per-user rate limit |
| WP challenge (POST) | Per-user rate limit |
| Invitations (create) | 10 invitations/day per user (`INVITATION_DAILY_LIMIT`) |

---

## JWT Token Structure

**WordPress SSO / WP Challenge Response Token:**

```json
{
  "sub": "clx...",
  "email": "john@example.com",
  "name": "John Doe",
  "role": "admin",
  "type": "sso_response",
  "jti": "unique-id",
  "iat": 1703001600,
  "exp": 1703001660
}
```

Token validity: 60 seconds. Signed with HS256 using `SSO_JWT_SECRET`.

---

## Webhooks (Future)

Planned webhook events:

- `user.created` - New user registered
- `user.updated` - User profile changed
- `user.deleted` - User removed
- `user.banned` - User banned
- `session.created` - New login
- `session.revoked` - Logout or session invalidated
