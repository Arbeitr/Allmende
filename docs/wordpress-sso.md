# WordPress SSO Integration

Single sign-on between Brand Platform and WordPress using JWT tokens, with bidirectional user synchronization including deletion/deactivation, two-factor authentication, and emergency offline access.

## Overview

Users authenticate on Brand Platform (better-auth) and receive a signed JWT to automatically log into WordPress. User lifecycle events (creation, deletion) are synchronized across all three systems: better-auth, Payload CMS, and WordPress.

### Security Model

**Zero-Trust Architecture**: WordPress trusts Brand Platform, but Brand Platform never trusts WordPress for authentication decisions.

- Brand Platform is the **single source of truth** for user credentials and authentication state
- WordPress receives **push-only updates** (credentials, session invalidation, emergency tokens)
- Telemetry from WordPress is treated as **untrusted/advisory** - it cannot modify authentication state
- Brand Platform acts as an **implicit second factor** - users must authenticate through Brand Platform for normal WordPress access
- Password changes in WordPress are **blocked** for SSO users

```
Brand Platform                          WordPress
────────────                           ─────────
                                       
User clicks "Login"  ───────────────►  Redirect to Brand Platform
                                       /login?redirect=wordpress
        │
        ▼
User enters credentials
signIn.email()
        │
        ▼
2FA verification (if enabled)
        │
        ▼
/api/auth/wordpress-token
Generate signed JWT
        │
        ▼
Redirect  ────────────────────────────►  /wp-login.php?sso_token=JWT
                                                │
                                                ▼
                                        Plugin validates JWT
                                        Creates/updates WP user
                                        Sets WP auth cookies
                                                │
                                                ▼
                                        User logged in ✅
```

## Configuration

### Brand Platform

Add to `.env`:
```env
# Generate with: openssl rand -hex 32
WORDPRESS_URL=http://wordpress.local  # production: HTTPS on a public host
WORDPRESS_SSO_SECRET=your-256-bit-secret-key-here

# Optional: Use soft delete (deactivate) instead of hard delete
WORDPRESS_SSO_SOFT_DELETE=false
```

### WordPress

Add to `wp-config.php`:
```php
// Brand Platform SSO Configuration (Required)
define('BRAND_PLATFORM_URL', 'http://localhost:3000');
define('BRAND_PLATFORM_SSO_SECRET', 'your-256-bit-secret-key-here'); // Same as Brand Platform

// User Deletion Configuration (Optional)
// Enable user deletion/deactivation feature (default: false - disabled for safety)
define('BRAND_PLATFORM_SSO_ENABLE_USER_DELETION', true);

// User ID to reassign content to when deleting users (defaults to first admin)
define('BRAND_PLATFORM_SSO_FALLBACK_USER_ID', 1);

// Set to true to deactivate users instead of deleting them (default: false)
define('BRAND_PLATFORM_SSO_SOFT_DELETE', false);

// Emergency Access Configuration (v2.0+)
define('BRAND_PLATFORM_SSO_EMERGENCY_ACCESS', true);      // Enable offline emergency login
define('BRAND_PLATFORM_SSO_TELEMETRY_ENABLED', true);     // Send login telemetry to Brand Platform

// Performance Tuning (Optional)
define('BRAND_PLATFORM_SSO_HEALTH_CHECK_TIMEOUT', 3);     // Health check timeout in seconds
define('BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL', 300);       // Cache health status for 5 minutes
define('BRAND_PLATFORM_SSO_EMERGENCY_RATE_LIMIT', 5);     // Max login attempts before lockout
define('BRAND_PLATFORM_SSO_EMERGENCY_LOCKOUT', 900);      // Lockout duration (15 minutes)

// Centralized User Management (v2.1+)
// Allow administrators to create local WordPress-only users (default: false)
define('BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS', false);
```

**Note:** You can also configure these settings in the WordPress admin under **Settings → Brand Platform SSO** instead of using constants.

## JWT Token Structure

```json
{
  "sub": "user-id-from-better-auth",
  "email": "user@example.com",
  "name": "John Doe",
  "role": "creator",
  "jti": "unique-token-id",
  "iat": 1703001600,
  "exp": 1703001660
}
```

| Claim | Description |
|-------|-------------|
| `sub` | User ID (better-auth) |
| `email` | User's email address |
| `name` | Display name |
| `role` | Brand Platform role |
| `jti` | Unique token ID (prevents replay) |
| `iat` | Issued at timestamp |
| `exp` | Expiration (60 seconds from issue) |

## Role Mapping

| Brand Platform | WordPress Role | WordPress Capabilities |
|----------------|----------------|------------------------|
| `admin` | `administrator` | Full site access |
| `sub-admin` | `editor` | Publish/edit posts, manage categories |
| `creator` | `editor` | Publish/edit posts, manage categories |
| `viewer` | `subscriber` | Read content, manage own profile |

## Two-Factor Authentication

Brand Platform supports TOTP-based two-factor authentication using the better-auth twoFactor plugin. 2FA adds an additional security layer and is role-based:

### 2FA Enforcement

| Role | 2FA Requirement |
|------|-----------------|
| `admin` | **Mandatory** for WordPress SSO |
| `sub-admin` | **Mandatory** for WordPress SSO |
| `creator` | **Mandatory** for WordPress SSO |
| `viewer` | Optional |

### Enabling 2FA

Users can enable 2FA through the Brand Platform dashboard:

1. Go to **Settings → Security**
2. Click **Enable Two-Factor Authentication**
3. Scan the QR code with an authenticator app (Google Authenticator, Authy, etc.)
4. Enter the verification code to confirm

### Backup Codes

When enabling 2FA, users receive 10 one-time backup codes (format: `XXXX-XXXX-XXXX`). These can be used if the authenticator app is unavailable. Store them securely!

## Emergency Offline Access

When Brand Platform is unavailable, SSO users can still access WordPress using emergency credentials.

### How It Works

1. Brand Platform generates emergency credentials (token + backup codes) when users are created or update 2FA settings
2. These credentials are **pushed** to WordPress as secure hashes (never stored in plain text)
3. WordPress periodically checks Brand Platform health (3-second timeout, 5-minute cache)
4. If Brand Platform is offline, the emergency login form appears automatically
5. Users can authenticate using their emergency token or a backup code

### Emergency Login Flow

```
WordPress Login Page
        │
        ├── Brand Platform Online ──► Normal SSO flow
        │
        └── Brand Platform Offline ──► Emergency Login Form
                    │
                    ▼
            User enters email + 
            emergency token OR backup code
                    │
                    ▼
            WordPress verifies hash
            (HMAC for token, PBKDF2 for codes)
                    │
                    ▼
            Success: Log in + audit log
            Failure: Rate limit + alert
```

### Emergency Credentials

| Credential Type | Format | Validity | Usage |
|-----------------|--------|----------|-------|
| Emergency Token | 32-character hex string | 30 days | Unlimited (until rotated) |
| Backup Codes | XXXX-XXXX-XXXX (10 codes) | Until used | One-time use |

### Rate Limiting

Emergency login is protected by rate limiting:
- **5 attempts** per IP address before lockout
- **15-minute lockout** after exceeding limit
- Lockout resets on successful login

### Telemetry (Advisory Only)

WordPress sends emergency login telemetry to Brand Platform hourly:
- Successful and failed login attempts
- IP addresses and timestamps
- Method used (token vs backup code)

⚠️ **Important:** This telemetry is **advisory only** and cannot modify authentication state in Brand Platform. It's used for audit logging in the `SsoAuditLog` collection (90-day TTL, admin read-only) and security alerts.

### Revoking Backup Codes

Super-admins can invalidate WordPress backup codes at `/dashboard/wordpress-sso` ("Revoke Backup Codes"), per user or for all users. This pushes an empty hash list to WordPress (`POST /api/wordpress-sso/revoke-backup-codes` with `{ "email": "..." }` or `{ "all": true }`); users generate new codes in their settings. Each revocation is written to the activity log.

### Secret Rotation

`WORDPRESS_SSO_SECRET` signs challenges, telemetry, JWTs and REST pushes. Both sides accept an optional previous secret for verification, so rotation needs no downtime:

1. Generate a new secret (`openssl rand -hex 32`).
2. On the platform set `WORDPRESS_SSO_SECRET=<new>` and `WORDPRESS_SSO_SECRET_PREVIOUS=<old>`; on WordPress set `BRAND_PLATFORM_SSO_SECRET=<new>` and `BRAND_PLATFORM_SSO_SECRET_PREVIOUS=<old>` (plugin ≥ 2.6.0). Order does not matter: each side signs with its current secret and accepts both.
3. Restart the platform and verify the health check at `/dashboard/wordpress-sso` and a test login.
4. After a few minutes (≥ the 5-minute signature window) remove both `*_PREVIOUS` settings.
5. Rotate backup codes if the old secret may have leaked.

### Alerts

Telemetry (successful emergency logins, 3+ failures per user) sends an email to all super-admins via Resend (`sendAdminAlertEmail`). Telemetry is signed over `<wordpress_url>:<timestamp>`.

### Token Rotation

Emergency tokens are automatically rotated when:
- User changes their password
- Telemetry shows 3+ failed login attempts
- Admin manually requests rotation
- Token approaches expiration

## Centralized User Management

Starting with v2.1, WordPress user management is restricted to enforce Brand Platform as the single source of truth for user data.

### What's Restricted for SSO Users

| Feature | SSO Users | Local Users |
|---------|-----------|-------------|
| Create via user-new.php | ❌ Blocked | ❌ Blocked (unless `ALLOW_LOCAL_USERS` enabled) |
| Edit email on profile.php | ❌ Read-only | ✅ Allowed |
| Password reset link on users.php | ❌ Hidden | ✅ Visible |
| Password fields on profile.php | ❌ Hidden (existing) | ✅ Visible |

### Admin Notice

A notice is displayed on `users.php` informing administrators that user management is centralized on Brand Platform, with a direct link to the Brand Platform user management page.

### Email Synchronization

Email changes made in Brand Platform are automatically synced to WordPress:

1. User updates email in Brand Platform (Payload CMS admin)
2. `beforeChange` hook in Users collection detects the change
3. `syncEmailChangeToWordPress()` calls `/wp-json/brand-platform-sso/v1/update-email`
4. WordPress updates the user's email address

**Sync is one-directional:** Brand Platform → WordPress only. Email changes in WordPress are blocked for SSO users.

### Allowing Local User Creation

For emergency scenarios where local WordPress-only accounts are needed, administrators can enable local user creation:

```php
// In wp-config.php
define('BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS', true);
```

When enabled, users with the `create_users` capability (administrators) can access `user-new.php` and create local accounts. These accounts are **not** SSO users and must be managed locally.

## Brand Platform Token Endpoint

### `POST /api/auth/wordpress-token`

Generates a signed JWT for WordPress SSO.

**Request:**
```typescript
// Requires authenticated session (cookie-based)
fetch('/api/auth/wordpress-token', {
  method: 'POST',
  credentials: 'include',
})
```

**Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "redirectUrl": "http://wordpress.local/wp-login.php?sso_token=eyJhbGciOiJIUzI1NiIs..."
}
```

**Errors:**
| Status | Message |
|--------|---------|
| 401 | Not authenticated |
| 500 | Token generation failed |

## WordPress Plugin

### Installation

Requires PHP 8.2+ (8.4 recommended). The WP-SSO dashboard flags PHP versions affected by CVE-2026-109618/109619; self-hosted servers are patched with `sudo bash setup.sh --php` (run on the host) (see [deployment.md](deployment.md)).

1. Copy `wordpress/brand-platform-sso/` to `wp-content/plugins/`
2. Activate "Brand Platform SSO" in WordPress admin
3. Configure `wp-config.php` with the shared secret

### Plugin Structure

```
wp-content/plugins/brand-platform-sso/
├── brand-platform-sso.php      # Main plugin file
├── includes/
│   ├── class-jwt-handler.php   # JWT decode/verify
│   ├── class-user-sync.php     # Create/update WP users
│   └── class-login-handler.php # Handle SSO login flow
└── README.md
```

### Plugin Hooks

```php
// Filter: Modify role mapping
add_filter('brand_platform_sso_role_map', function($map) {
    $map['creator'] = 'author'; // Change creator to author instead of editor
    return $map;
});

// Action: After SSO user creation
add_action('brand_platform_sso_user_created', function($wp_user_id, $sso_data) {
    // Custom logic after user creation
}, 10, 2);

// Action: After SSO login
add_action('brand_platform_sso_login_success', function($wp_user, $sso_data) {
    // Custom logic after login
}, 10, 2);

// Action: After SSO user deletion (hard delete)
add_action('brand_platform_sso_user_deleted', function($wp_user_id, $email, $fallback_user_id) {
    // Custom logic after user deletion
    // $fallback_user_id is the user content was reassigned to
}, 10, 3);

// Action: After SSO user deactivation (soft delete)
add_action('brand_platform_sso_user_disabled', function($wp_user_id, $email) {
    // Custom logic after user deactivation
}, 10, 2);

// Action: After SSO user reactivation
add_action('brand_platform_sso_user_reactivated', function($wp_user_id, $email) {
    // Custom logic after user reactivation
}, 10, 2);

// Action: After WordPress sessions invalidated (v2.0+)
add_action('brand_platform_sso_sessions_invalidated', function($wp_user_id, $email) {
    // Custom logic after session invalidation
    // Example: Invalidate custom caches, logout from third-party services
}, 10, 2);
```

### User Provisioning

When a user logs in via SSO:

1. **Check if user exists** by email
2. **If exists**: Update name and role (if changed)
3. **If not exists**: Create new user
   - Username: Sanitized email prefix (`john` from `john@example.com`)
   - If collision: Add suffix (`john_2`, `john_3`, etc.)
   - Password: Random (user can't login with password)
   - Role: Mapped from Brand Platform role

### Security

- **Single-use tokens**: Each `jti` can only be used once (stored in transient for 5 minutes)
- **Short expiry**: Tokens expire 60 seconds after creation
- **Signature verification**: HMAC-SHA256 with shared secret
- **HTTPS required**: In production, tokens only accepted over HTTPS
- **2FA check**: Admins and creators must complete 2FA before token generation
- **Rate limiting**: 10 auth attempts per minute per IP, 5 failures → 15-minute lockout
- **Password blocking**: SSO users cannot change passwords in WordPress

## Session Invalidation

When a user changes their password in Brand Platform:

1. Better-auth triggers password change hook
2. Brand Platform calls WordPress `/invalidate-sessions` endpoint
3. WordPress destroys all sessions for that user
4. User must re-authenticate via SSO
5. New emergency credentials are generated and synced

## User Deletion Sync

When a user is deleted from Brand Platform (either via better-auth or Payload Admin), the deletion is automatically synchronized to WordPress.

### Deletion Flow

```
User Deleted in Brand Platform
            │
            ├─── Deleted via better-auth ───┐
            │    (admin.removeUser)         │
            │            │                  │
            │            ▼                  │
            │    databaseHooks.user.delete  │
            │            │                  │
            │            ├── Sync to WordPress (delete/deactivate)
            │            └── Delete Payload user (with context flag)
            │
            └─── Deleted via Payload Admin ─┐
                         │                  │
                         ▼                  │
                 afterDelete hook           │
                 (checks context flag)      │
                         │                  │
                         └── Sync to WordPress (delete/deactivate)
```

### Hard Delete vs Soft Delete

| Mode | WordPress Action | Content Handling | User Can Re-login |
|------|------------------|------------------|-------------------|
| **Hard Delete** (default) | User permanently removed | Reassigned to fallback admin | Only if recreated |
| **Soft Delete** | User deactivated (blocked) | Preserved under user | Yes, auto-reactivates on SSO login |

### Configuration

**Brand Platform** (`.env`):
```env
WORDPRESS_SSO_SOFT_DELETE=true  # Enable soft delete mode
```

**WordPress** (`wp-config.php`):
```php
// Enable user deletion feature (REQUIRED for delete sync to work)
define('BRAND_PLATFORM_SSO_ENABLE_USER_DELETION', true);

// Fallback user for content reassignment (hard delete only)
define('BRAND_PLATFORM_SSO_FALLBACK_USER_ID', 1);

// Default to soft delete
define('BRAND_PLATFORM_SSO_SOFT_DELETE', true);
```

Or configure via **Settings → Brand Platform SSO** in WordPress admin:

| Setting | Description |
|---------|-------------|
| **Benutzer-Löschung aktivieren** | Enable/disable the deletion REST API endpoints |
| **Soft-Delete-Modus** | Deactivate users instead of permanently deleting them |

> ⚠️ **Important:** User deletion is **disabled by default** for safety. You must explicitly enable it in WordPress settings or via the `BRAND_PLATFORM_SSO_ENABLE_USER_DELETION` constant.

### REST API Endpoints

#### Delete User

```
DELETE /wp-json/brand-platform-sso/v1/delete-user
```

**Authentication:** the signature is sent as `?sig=<hmac>&ts=<ms>` query parameters (LiteSpeed/FastCGI hosts such as Hostinger strip custom `X-` headers). The platform also sends `X-SSO-Signature`/`X-SSO-Timestamp`, and plugins accept both (query first).

**Headers (legacy fallback):**
| Header | Description |
|--------|-------------|
| `X-SSO-Signature` | HMAC-SHA256 signature of `email:timestamp` |
| `X-SSO-Timestamp` | Unix timestamp in milliseconds |

**Body:**
```json
{
  "email": "user@example.com",
  "soft_delete": false
}
```

**Response (Success):**
```json
{
  "success": true,
  "action": "deleted",
  "user_id": 123,
  "reassigned_to": 1,
  "message": "User deleted and content reassigned"
}
```

#### Reactivate User

```
POST /wp-json/brand-platform-sso/v1/reactivate-user
```

**Body:**
```json
{
  "email": "user@example.com"
}
```

#### Sync Emergency Credentials

```
POST /wp-json/brand-platform-sso/v1/emergency-credentials
```

**Headers:**
| Header | Description |
|--------|-------------|
| `X-SSO-Signature` | HMAC-SHA256 signature |
| `X-SSO-Timestamp` | Unix timestamp in milliseconds |

**Body:**
```json
{
  "email": "user@example.com",
  "token_hash": "sha256-hmac-of-emergency-token",
  "token_expires_at": 1706745600000,
  "backup_code_hashes": ["pbkdf2-hash-1", "pbkdf2-hash-2", ...],
  "backup_code_salt": "random-salt-for-pbkdf2"
}
```

**Response:**
```json
{
  "success": true,
  "user_id": 123,
  "message": "Emergency credentials updated"
}
```

#### Invalidate Sessions

```
POST /wp-json/brand-platform-sso/v1/invalidate-sessions
```

Called when user changes password in Brand Platform.

**Body:**
```json
{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "success": true,
  "user_id": 123,
  "message": "All sessions invalidated"
}
```

### Security

- **Signature verification**: HMAC-SHA256 with shared secret
- **Timestamp validation**: 5-minute window to prevent replay attacks
- **SSO users only**: Only users with `_brand_platform_sso` meta can be deleted via API
- **Fallback protection**: Cannot delete the configured fallback admin user

### Soft Delete Behavior

When soft delete is enabled:

1. User's `_brand_platform_sso_disabled` meta is set to `true`
2. User's role is demoted to `subscriber`
3. All active sessions are destroyed
4. Login attempts show "Account disabled" error

**Automatic Reactivation**: If the same email logs in via SSO again, the disabled flag is automatically cleared and the user is reactivated with their proper role.

## Login Flow Implementation

### Brand Platform Login Page

```typescript
// src/app/(frontend)/login/page.tsx
'use client'

import { signIn } from '@/lib/auth-client'
import { useSearchParams, useRouter } from 'next/navigation'

export default function LoginPage() {
  const searchParams = useSearchParams()
  const redirect = searchParams.get('redirect')
  const router = useRouter()
  
  const handleSubmit = async (email: string, password: string) => {
    const { error } = await signIn.email({ email, password })
    
    if (!error) {
      if (redirect === 'wordpress') {
        // Get WordPress SSO token and redirect
        const res = await fetch('/api/auth/wordpress-token', {
          method: 'POST',
          credentials: 'include',
        })
        const { redirectUrl } = await res.json()
        window.location.href = redirectUrl
      } else {
        router.push(redirect || '/')
      }
    }
  }
  
  // ... form UI
}
```

### WordPress Login Button

Add to WordPress theme or login page:

```php
// In theme's functions.php or a plugin
function brand_platform_login_button() {
    $brand_platform_url = BRAND_PLATFORM_URL;
    $return_url = urlencode(home_url());
    
    $sso_url = "{$brand_platform_url}/login?redirect=wordpress&return={$return_url}";
    
    echo '<a href="' . esc_url($sso_url) . '" class="button button-primary">';
    echo 'Login with Brand Platform';
    echo '</a>';
}

// Add to login form
add_action('login_form', 'brand_platform_login_button');
```

## Logout Flow

### Option 1: Independent Logout
Each system manages its own logout. User must logout separately.

### Option 2: Chained Logout (Recommended)
When user logs out of Brand Platform, also log out of WordPress:

```typescript
// Brand Platform signOut handler
const handleLogout = async () => {
  await signOut()
  
  // Redirect to WordPress logout, then back to Brand Platform
  const wpLogoutUrl = `${process.env.WORDPRESS_URL}/wp-login.php?action=logout`
  const returnUrl = encodeURIComponent(window.location.origin)
  window.location.href = `${wpLogoutUrl}&redirect_to=${returnUrl}`
}
```

## Troubleshooting

### Token Validation Failed

1. **Check secrets match**: `WORDPRESS_SSO_SECRET` must equal `BRAND_PLATFORM_SSO_SECRET` in WordPress
2. **Check clock sync**: Servers must have synchronized time (NTP)
3. **Check HTTPS**: In production, tokens rejected over HTTP

### User Not Created

1. **Check email format**: Must be valid email
2. **Check username collision**: Plugin adds suffix if username exists
3. **Check WordPress user limit**: Some hosts limit user creation

### Role Not Updated

1. **Check role mapping**: Verify Brand Platform role exists in map
2. **Check WordPress role exists**: Custom roles must be registered
3. **Check user meta**: Role stored in `wp_capabilities`

## Testing

### Manual Test Flow

1. Go to `http://wordpress.local/wp-login.php`
2. Click "Login with Brand Platform"
3. Enter credentials on Brand Platform
4. Verify redirect back to WordPress, logged in
5. Check user role in WordPress admin

### Test Token Generation

```bash
# Get token from Brand Platform (requires session cookie)
curl -X POST http://localhost:3000/api/auth/wordpress-token \
  -H "Cookie: better-auth.session_token=..." \
  -v

# Decode JWT (for debugging)
echo "eyJhbGciOiJIUzI1NiIs..." | cut -d'.' -f2 | base64 -d
```
