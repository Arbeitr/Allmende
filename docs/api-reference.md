# API Reference

Authentication and SSO API endpoints.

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

**`POST /api/auth/payload-bridge`**

Create a Payload CMS session from better-auth session.

```typescript
// Request (no body, uses better-auth session cookie)

// Response 200
{
  "success": true,
  "user": {
    "id": 1,
    "email": "john@example.com",
    "role": "admin"
  }
}
// Also sets: payload-token cookie

// Response 401
{
  "error": "Not authenticated"
}
```

### WordPress Token

**`POST /api/auth/wordpress-token`**

Generate JWT for WordPress SSO.

```typescript
// Request (no body, uses better-auth session cookie)

// Response 200
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "redirectUrl": "http://qupils.local/wp-login.php?sso_token=eyJ..."
}

// Response 401
{
  "error": "Not authenticated"
}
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
| Sign in | 5 requests/minute per IP |
| Sign up | 3 requests/minute per IP |
| Password reset | 3 requests/minute per email |
| Admin operations | 100 requests/minute per user |

---

## Webhooks (Future)

Planned webhook events:

- `user.created` - New user registered
- `user.updated` - User profile changed
- `user.deleted` - User removed
- `user.banned` - User banned
- `session.created` - New login
- `session.revoked` - Logout or session invalidated
