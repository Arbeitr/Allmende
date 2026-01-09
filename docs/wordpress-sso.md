# WordPress SSO Integration

Single sign-on between Brand Platform and WordPress using JWT tokens, with bidirectional user synchronization including deletion/deactivation.

## Overview

Users authenticate on Brand Platform (better-auth) and receive a signed JWT to automatically log into WordPress. User lifecycle events (creation, deletion) are synchronized across all three systems: better-auth, Payload CMS, and WordPress.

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
SSO_JWT_SECRET=your-256-bit-secret-key-here
WORDPRESS_URL=http://qupils.local
WORDPRESS_SSO_SECRET=your-256-bit-secret-key-here  # Same as SSO_JWT_SECRET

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
| `creator` | `editor` | Publish/edit posts, manage categories |
| `viewer` | `subscriber` | Read content, manage own profile |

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
  "redirectUrl": "http://qupils.local/wp-login.php?sso_token=eyJhbGciOiJIUzI1NiIs..."
}
```

**Errors:**
| Status | Message |
|--------|---------|
| 401 | Not authenticated |
| 500 | Token generation failed |

## WordPress Plugin

### Installation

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

**Headers:**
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

1. **Check secrets match**: `SSO_JWT_SECRET` must be identical in both systems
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

1. Go to `http://qupils.local/wp-login.php`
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
