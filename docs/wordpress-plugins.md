# WordPress Plugins

Brand Platform ships three WordPress plugins in `wordpress/`. Together they make a WordPress site a satellite of Brand Platform: Brand Platform owns user accounts and authentication, and WordPress receives logins, user lifecycle changes, and emergency credentials from it.

| Plugin | Directory | Version | Purpose |
|--------|-----------|---------|---------|
| Brand Platform SSO | `wordpress/brand-platform-sso/` | 2.5.7 | JWT login from Brand Platform, user provisioning, push-only REST endpoints, emergency backup-code login, telemetry |
| Brand Platform Dashboard Widget | `wordpress/brand-platform-dashboard-widget/` | 1.0.7 | WP admin dashboard widget showing SSO connection status, configuration, user stats, and the local emergency-login audit log |
| Brand Platform User Menu | `wordpress/brand-platform-user-menu/` | 1.5.1 | Cache-safe login button / avatar dropdown for theme navigation menus |

This page documents the plugins themselves (installation, hooks, endpoints, internals, security model). For the Brand Platform side of the integration (configuration, 2FA enforcement, emergency-access UI) see [wordpress-sso.md](wordpress-sso.md), [authentication.md](authentication.md) and [environment-variables.md](environment-variables.md).

## Architecture

```mermaid
flowchart LR
  subgraph BP["Brand Platform (Next.js)"]
    LOGIN["/login?redirect=wordpress"]
    TOKEN["POST /api/auth/wordpress-token"]
    EMER["POST /api/auth/emergency-credentials"]
    TELE["POST /api/wordpress-telemetry"]
    STATUS["GET /api/wordpress-sso/status"]
    HEALTH["GET /api/health"]
    SYNC["src/lib/wordpress-sync.ts"]
    AUDIT[("sso-audit-log")]
  end

  subgraph WP["WordPress"]
    SSO["brand-platform-sso"]
    WIDGET["brand-platform-dashboard-widget"]
    MENU["brand-platform-user-menu"]
    LOG[("wp_brand_platform_emergency_log")]
  end

  SSO -- "SSO button links to" --> LOGIN
  LOGIN --> TOKEN
  TOKEN -- "302 to wp-login.php?sso_token=JWT" --> SSO
  SYNC -- "HMAC-signed REST: emergency-credentials, invalidate-sessions, update-email, delete-user, reactivate-user" --> SSO
  EMER --> SYNC
  STATUS -- "HMAC-signed POST /health" --> SSO
  SSO -- "GET availability check" --> HEALTH
  WIDGET -- "GET availability check" --> HEALTH
  SSO -- "hourly cron, HMAC-signed" --> TELE
  TELE --> AUDIT
  SSO --> LOG
  WIDGET -- "reads" --> LOG
  MENU -- "links to /settings/*, /dashboard" --> BP
```

All Brand Platform → WordPress traffic is **push-only**. WordPress → Brand Platform traffic is limited to the unauthenticated availability check (`/api/health`) and advisory telemetry, which Brand Platform logs but never uses for authentication decisions (`src/app/api/wordpress-telemetry/route.ts`).

## Requirements

| | SSO | Dashboard Widget | User Menu |
|---|---|---|---|
| PHP (plugin header + readme) | 8.2+ | 8.2+ | 8.2+ |
| WordPress "Requires at least" (readme) | 5.0 | 6.0 | 6.0 |
| WordPress "Tested up to" (readme) | 6.4 | 6.9 | 6.8 |
| Depends on | Brand Platform with `WORDPRESS_URL` + `WORDPRESS_SSO_SECRET` set and `wordpressSsoEnabled` on | Brand Platform SSO plugin active (`Requires Plugins: brand-platform-sso`, also enforced on activation) | Nothing (reads `BRAND_PLATFORM_URL` if the SSO plugin's constant is defined) |

The PHP 8.2 minimum is motivated in the SSO plugin changelog (v2.5.7) by PHP 7.x/8.1 being EOL and affected by CVE-2026-109618/109619. For patching PHP on WordPress hosts see `sudo bash setup.sh --php` (run on the host) in [deployment.md](deployment.md).

## Building and Installing

Each plugin has a build script that produces an uploadable ZIP and a checksum file next to it:

```bash
bash wordpress/build-plugin.sh                  # → wordpress/brand-platform-sso.zip
bash wordpress/build-dashboard-widget-plugin.sh # → wordpress/brand-platform-dashboard-widget.zip
bash wordpress/build-user-menu-plugin.sh        # → wordpress/brand-platform-user-menu.zip
```

What the scripts do (all three are identical apart from names):

1. Abort if the plugin directory is missing; delete an existing ZIP.
2. **Version consistency check**: extract `* Version:` from the plugin header and the version constant (`BRAND_PLATFORM_SSO_VERSION`, `BP_DASHBOARD_WIDGET_VERSION`, `BPUM_VERSION`) and abort with `Error: Version mismatch!` if they differ. Uses `grep -oP`, so GNU grep is required.
3. `zip -r` the plugin folder, excluding `.DS_Store`, `__MACOSX`, `.git*`, `.env*`, `phpunit*`, `tests/`, `.phpcs*`, `phpstan*`.
4. Write `<plugin>.zip.sha256` in `sha256sum` format (`<hash>  <file>`).

The ZIPs and their `.sha256` files are committed in `wordpress/`, and every [platform release](https://github.com/Arbeitr/Allmende/releases/latest) carries them as assets, so download them from the release your server runs. After changing a plugin, rebuild and commit its ZIP and checksum; CI fails while a ZIP differs from its source. Verify a ZIP before uploading it:

```bash
cd wordpress # or the folder you downloaded the files to
sha256sum -c brand-platform-sso.zip.sha256
sha256sum -c brand-platform-dashboard-widget.zip.sha256
sha256sum -c brand-platform-user-menu.zip.sha256
# Expected: "<file>: OK" for each
```

A checksum only proves the ZIP matches the checksum file committed alongside it; it is not a signature. Obtain both from the repository you trust.

**Install**: WordPress Admin → Plugins → Add New → Upload Plugin → choose ZIP → Install Now → Activate. Install and activate **Brand Platform SSO first**; the dashboard widget refuses to activate without it.

## Brand Platform SSO (`brand-platform-sso`)

Single file: `brand-platform-sso.php` (class `Brand_Platform_SSO`, singleton). Text strings are German.

### Configuration

Every setting can be set as a `wp-config.php` constant or as a WP option via **Settings → Brand Platform SSO** (`options-general.php?page=brand-platform-sso`, capability `manage_options`). Constants always win; when a constant is defined, the corresponding settings field is rendered disabled.

| Constant | WP option | Default | Effect |
|----------|-----------|---------|--------|
| `BRAND_PLATFORM_URL` | `brand_platform_url` | `''` (settings field shows `http://localhost:3000`) | Brand Platform base URL |
| `BRAND_PLATFORM_SSO_SECRET` | `brand_platform_sso_secret` | `''` | Shared HMAC secret. Must equal `WORDPRESS_SSO_SECRET` on Brand Platform. When set as constant, the field shows `********` |
| — | `brand_platform_hide_wp_form` | `'1'` | Hide the native username/password fields on `wp-login.php` behind a link |
| `BRAND_PLATFORM_SSO_EMERGENCY_ACCESS` | `brand_platform_emergency_access` | `'1'` (enabled) | Offline emergency login with backup codes |
| `BRAND_PLATFORM_SSO_TELEMETRY_ENABLED` | `brand_platform_telemetry_enabled` | `'1'` (enabled) | Hourly push of emergency-login events |
| `BRAND_PLATFORM_SSO_ENABLE_USER_DELETION` | `brand_platform_enable_user_deletion` | `'0'` (disabled) | Registers `/delete-user` and `/reactivate-user` |
| `BRAND_PLATFORM_SSO_SOFT_DELETE` | `brand_platform_soft_delete` | `'0'` | Default deletion mode when the request omits `soft_delete` |
| `BRAND_PLATFORM_SSO_FALLBACK_USER_ID` | — | first administrator by ID | Content owner after hard delete; must have `manage_options` or it is ignored |
| `BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS` | `brand_platform_allow_local_users` | `'0'` | Allow admins to create local users on `user-new.php` |
| `BRAND_PLATFORM_SSO_HEALTH_CHECK_TIMEOUT` | — | `3` s | Timeout of the availability check |
| `BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL` | — | `300` s | Cache TTL of the availability result |
| `BRAND_PLATFORM_SSO_EMERGENCY_RATE_LIMIT` | — | `5` | Failed emergency logins per IP before lockout |
| `BRAND_PLATFORM_SSO_EMERGENCY_LOCKOUT` | — | `900` s | Lockout duration |

> The doc comment at the top of the plugin file lists `BRAND_PLATFORM_SSO_ENABLE_EMERGENCY_ACCESS`, but the code reads `BRAND_PLATFORM_SSO_EMERGENCY_ACCESS`. Use the latter.

Minimal `wp-config.php`:

```php
define('BRAND_PLATFORM_URL', 'https://brand.example.com');
define('BRAND_PLATFORM_SSO_SECRET', '<same value as WORDPRESS_SSO_SECRET>');
```

Brand Platform side (see [environment-variables.md](environment-variables.md)): `WORDPRESS_URL` (must be an `http(s)` URL; no trailing-slash requirement), `WORDPRESS_SSO_SECRET`, optionally `WORDPRESS_SSO_SOFT_DELETE` and `WORDPRESS_SSO_BACKUP_CODE_COUNT` (default 10), and the `wordpressSsoEnabled` flag in the PlatformSettings global (default on). When that flag is off, `wordpress-token`, `wp-challenge`, `emergency-credentials` and `wordpress-sso/status` all return `403 Feature disabled`.

### WordPress hooks

| Hook | Handler | Behaviour |
|------|---------|-----------|
| `init` | `handle_sso_login` | Consumes `?sso_token=` on any front-end or admin request |
| `login_init` | `handle_emergency_login` | Processes the emergency form POST |
| `login_form` | `add_sso_button` | Renders SSO button, emergency form, or offline notice |
| `login_enqueue_scripts` | `enqueue_login_styles` | CSS + JS that hides the native login fields |
| `login_footer` | `add_local_login_link` | When Brand Platform is offline, appends "Mit lokalem Konto anmelden" (`?show_wp_form=1`) |
| `login_message` | `show_sso_message` | Message for `?sso_logout` |
| `authenticate` (prio 30) | `block_disabled_user_login` | Rejects users with `_brand_platform_sso_disabled` |
| `show_password_fields`, `allow_password_reset` | | Disabled for SSO users |
| `user_profile_update_errors` | `block_profile_changes_for_sso` | Rejects password, email and role changes for SSO users |
| `load-user-new.php`, `admin_menu` | `restrict_user_creation`, `modify_admin_menus` | `wp_die` 403 on `user-new.php` and removes the submenu unless local users are allowed |
| `show_user_profile`, `edit_user_profile` | `restrict_email_field`, `restrict_role_field` | Makes email/role read-only (client-side) with a link to Brand Platform |
| `set_user_role` | `block_bulk_role_change` | Reverts role changes on SSO users unless `BRAND_PLATFORM_SSO_SYNCING` is defined |
| `user_row_actions` | | Removes "reset password" for SSO users |
| `manage_users_columns` / `manage_users_custom_column` | | "Herkunft" column: Brand Platform / Brand Platform (deaktiviert) / Lokal |
| `admin_head-users.php` | | CSS also hides bulk actions and the role-change controls |
| `wp_is_application_passwords_available_for_user` | `restrict_application_passwords` | Application passwords only for users with `administrator` |
| `rest_api_init` | `register_rest_routes` | REST endpoints below |
| `wp_scheduled_delete` | `cleanup_used_tokens` | Prunes the JWT replay list |
| `brand_platform_send_telemetry` (hourly, scheduled on activation) | `send_pending_telemetry` | Telemetry push |

Activation (`register_activation_hook`) creates the table `{prefix}brand_platform_emergency_log` via `dbDelta` and schedules the hourly telemetry event.

**User meta written by the plugin**: `_brand_platform_sso` (marks an SSO user), `_brand_platform_user_id` (better-auth `sub`), `_brand_platform_sso_disabled` / `_brand_platform_sso_disabled_at`, `_backup_code_hashes`, `_backup_code_salt`, `_remaining_backup_codes`.

**Action hooks fired for integrators**: `brand_platform_sso_sessions_invalidated`, `brand_platform_sso_email_updated`, `brand_platform_sso_user_disabled`, `brand_platform_sso_user_deleted`, `brand_platform_sso_user_reactivated`.

### Login page behaviour

`add_sso_button` decides what is rendered inside `#loginform`:

```mermaid
flowchart TD
  A["wp-login.php"] --> B{"?show_wp_form=1"}
  B -- yes --> N["Native WP form only"]
  B -- no --> C{"Brand Platform reachable?"}
  C -- no --> D{"Emergency access enabled?"}
  D -- yes --> E["Emergency backup-code form"]
  D -- no --> F["Offline notice + native WP form"]
  C -- yes --> G{"?emergency=1 and emergency enabled?"}
  G -- yes --> E
  G -- no --> H["Button: Mit Brand Platform fortfahren\nlinks to BRAND_PLATFORM_URL/login?redirect=wordpress"]
  H --> I{"Hide WP form setting?"}
  I -- yes --> J["Fallback link to show native form\n+ Notfall-Anmeldung link if enabled"]
```

Hiding the native form is done in the browser (a CSS class added by inline JS); the fields remain in the HTML and `wp-login.php` still accepts username/password POSTs. It is a UX measure, not an access control. SSO users cannot use the native form in practice because the plugin gives them a random 24-character password (`wp_generate_password(24, true, true)`) that is never disclosed.

### REST endpoints (namespace `brand-platform-sso/v1`)

| Method | Route | Registered | Auth | Called by Brand Platform from |
|--------|-------|------------|------|------------------------------|
| POST | `/emergency-credentials` | always | `verify_sso_signature` | `syncEmergencyCredentialsToWordPress()` |
| POST | `/invalidate-sessions` | always | `verify_sso_signature` | `syncSessionInvalidationToWordPress()` (after `/change-password`, `/reset-password`, `/reset-password/verify` in `src/lib/auth.ts`) |
| POST | `/update-email` | always | `verify_sso_signature` (over the **old** email) | `syncEmailChangeToWordPress()` (Payload `users` `beforeChange` on email change) |
| POST | `/health` | always | `verify_health_signature` | `GET /api/wordpress-sso/status` |
| DELETE | `/delete-user` | only if user deletion enabled | `verify_sso_signature` | `syncDeleteToWordPress()` (better-auth `user.delete.before`, Payload `users` `afterDelete`) |
| POST | `/reactivate-user` | only if user deletion enabled | `verify_sso_signature` | `syncReactivateToWordPress()` (defined; no caller found in `src/`) |

Response and error codes:

| Route | Success body | Errors |
|-------|-------------|--------|
| `/emergency-credentials` | `{ success, user_id, message }` | 404 `user_not_found` |
| `/invalidate-sessions` | `{ success, user_id, message }` — calls `WP_Session_Tokens::destroy_all()` | 404 `user_not_found` |
| `/update-email` | `{ success, user_id, old_email, new_email }` | 400 `missing_new_email`, 404 `user_not_found`, 409 `email_exists`, 500 `update_failed` |
| `/delete-user` | `{ success, action: "disabled" \| "deleted", ... }` | 404 `user_not_found`, 400 `not_sso_user`, 500 `no_fallback_user`, 400 `cannot_delete_fallback`, 500 `delete_failed` |
| `/reactivate-user` | `{ success, action: "reactivated" \| "already_active" }` | 404 `user_not_found` |
| `/health` | `{ active, plugin_version, php_version, wp_version, sso_users_count, remaining_backup_codes, emergency_access_enabled, telemetry_enabled, user_deletion_enabled, soft_delete }` | see signature errors |

Brand Platform treats a 404 from any sync call as success (`action: 'not_found'`), because the user may never have logged into WordPress.

Soft delete (`deactivate_user`) sets `_brand_platform_sso_disabled`, demotes the user to `subscriber`, and destroys all sessions. Hard delete calls `wp_delete_user($id, $fallback_user_id)`. Only users with `_brand_platform_sso` can be deleted or deactivated through the API.

### Brand Platform endpoints used by the plugin

| Brand Platform route | Used by | Auth |
|----------------------|---------|------|
| `GET /api/health` | `is_brand_platform_available()` (SSO plugin), `ping_brand_platform()` (widget) | none; responds `{ status, timestamp }`, `Cache-Control: no-store` |
| `POST /api/wordpress-telemetry` | `send_pending_telemetry()` | HMAC headers (below) |
| `/login?redirect=wordpress` | SSO button | browser session |

`/api/auth/wp-challenge` (challenge-response login with `nonce`/`timestamp`/`callback`/`signature` and an `sso_response` JWT) exists on Brand Platform, but the WordPress plugin does not generate challenges or handle `sso_response`. The plugin only implements the `sso_token` flow.

## Security Model

### Trust boundaries

- Brand Platform is the only system that authenticates users with passwords, TOTP and sessions. WordPress accepts a login only if it carries a valid HMAC signature from Brand Platform, or (offline only) a valid one-time backup code whose hash Brand Platform pushed earlier.
- All lifecycle changes flow Brand Platform → WordPress and are authenticated with the shared secret.
- WordPress → Brand Platform data (telemetry) is signed but treated as untrusted: it is stored in `sso-audit-log` and triggers admin emails, nothing else.

### SSO login flow

```mermaid
sequenceDiagram
  autonumber
  participant U as Browser
  participant WP as WordPress (SSO plugin)
  participant BP as Brand Platform
  U->>WP: GET wp-login.php
  WP->>BP: GET /api/health (cached 300 s)
  BP-->>WP: 200
  WP-->>U: Button links to BP /login?redirect=wordpress
  U->>BP: GET /login?redirect=wordpress
  alt No better-auth session
    U->>BP: signIn.email, then twoFactor.verifyTotp if enabled
  end
  U->>BP: POST /api/auth/wordpress-token (session cookie)
  BP->>BP: Feature flag, IP rate limit, session, 2FA check for admin/sub-admin/creator
  BP->>BP: checkAndRegenerateBackupCodes
  BP-->>U: token + redirectUrl
  U->>WP: GET /wp-login.php?sso_token=JWT
  WP->>WP: Verify HS256 signature, exp, required claims
  WP->>WP: Reject if jti already used, else store jti
  WP->>WP: Find user by email or create, set role and SSO meta
  WP-->>U: Set auth cookie, redirect to redirect_to or wp-admin
```

### SSO token (`sso_token`)

Issued by `POST /api/auth/wordpress-token` (`src/app/api/auth/wordpress-token/route.ts`):

| Property | Value |
|----------|-------|
| Format | JWT, `alg: HS256`, signed with `jose` using `WORDPRESS_SSO_SECRET` |
| Claims | `sub` (better-auth user ID), `jti` (`crypto.randomUUID()`), `iat`, `exp = iat + 60`, `email`, `name` (falls back to the local part of the email), `role` (already mapped to a WP role) |
| `iss` / `aud` | Not set and not checked |
| Delivery | `redirectUrl = ${WORDPRESS_URL}/wp-login.php?sso_token=<JWT>`; the browser follows it from `LoginClient.tsx` |
| Preconditions | `wordpressSsoEnabled`, IP rate limit, valid better-auth session, `WORDPRESS_SSO_SECRET` and valid `WORDPRESS_URL`; roles `admin`, `sub-admin`, `creator` must have `twoFactorEnabled` or get `403 { requiresTwoFactor: true, redirectTo: '/settings/two-factor' }` |

Validation in WordPress (`validate_token`):

1. Secret must be configured (`config_error`).
2. Exactly three dot-separated parts (`invalid_token`).
3. Recompute `HMAC-SHA256(header.payload, secret)`, base64url-encode, compare with `hash_equals` (`invalid_signature`). The header's `alg` is not read; the plugin always verifies HS256, so `alg: none` or other algorithms fail the signature check.
4. Decode payload (`invalid_payload`).
5. If `exp` is present and in the past → `token_expired`. `iat` is not checked.
6. Require `sub`, `email`, `role`, `jti` (`missing_claim`).
7. **Replay protection**: if `jti` is in the `brand_platform_used_tokens` option → `wp_die` "Dieser Anmelde-Token wurde bereits verwendet." Otherwise the `jti` is stored with its `exp`. `cleanup_used_tokens` (on WP core's daily `wp_scheduled_delete`) removes entries more than 300 s past expiry. The check and the write are a plain `get_option`/`update_option` pair, not an atomic operation.

Any validation error ends in `wp_die(..., 'SSO-Fehler', 403)`; user creation errors in `wp_die(..., 500)`.

After validation, `get_or_create_user` looks up the user **by email**:

- Existing user: clears the soft-delete flag (reactivation on login), sets the role from the token, updates `display_name` if `name` differs. This applies to any WordPress account with that email, including one created locally.
- New user: username = sanitized email local part + `_` + 6 hex chars, random 24-char password, role from token, `_brand_platform_sso = true`, `_brand_platform_user_id = sub`.

Then `wp_set_auth_cookie($id, true)` (remember-me) and `wp_safe_redirect` to `redirect_to` (if given) or `admin_url()`. `wp_safe_redirect` only allows the site's own host and allowed redirect hosts.

### Role mapping

| Brand Platform role | Token `role` (`mapRoleToWordPress`) | WordPress role (`map_role`) |
|---------------------|-------------------------------------|-----------------------------|
| `admin` | `administrator` | `administrator` |
| `creator` | `editor` | `editor` |
| `viewer` | `subscriber` | `subscriber` |
| `sub-admin`, `yunohost_setup`, anything else | `subscriber` | `subscriber` |

The plugin's `map_role` also accepts the raw names `admin`, `creator`, `viewer` and maps unknown values to `subscriber`. Role changes made in WordPress to SSO users are reverted (`block_bulk_role_change`) or rejected (`block_profile_changes_for_sso`); the plugin's own role writes define `BRAND_PLATFORM_SSO_SYNCING` to bypass that guard.

### HMAC-signed server-to-server requests

| Direction | Endpoint | Signed message | Transport | Window |
|-----------|----------|----------------|-----------|--------|
| BP → WP | `/emergency-credentials`, `/invalidate-sessions`, `/update-email`, `/delete-user`, `/reactivate-user` | `email + ":" + timestampMs` | headers `X-SSO-Signature` (hex), `X-SSO-Timestamp` (ms) | ±5 min |
| BP → WP | `/health` | `"health:" + timestampMs` | query params `?sig=&ts=` (custom headers are stripped by some LiteSpeed/FastCGI hosts) | ±5 min |
| WP → BP | `/api/wordpress-telemetry` | `wordpress_url + ":" + timestampMs` | headers `X-SSO-Signature`, `X-SSO-Timestamp` | ±5 min |

All use HMAC-SHA256 with the shared secret and constant-time comparison (`hash_equals` in PHP, `crypto.timingSafeEqual` in Node). Properties that follow from the signed message:

- The request body is not covered by the signature except for the `email` (or `wordpress_url`). Fields such as `soft_delete`, `new_email`, `backup_code_hashes` or telemetry `events` are not authenticated by the HMAC.
- There is no nonce: a captured request can be replayed within the 5-minute window.
- Confidentiality and integrity of the body therefore depend on TLS between the two systems. `syncDeleteToWordPress` and the status route reject non-`http(s)` `WORDPRESS_URL` values (SSRF guard), but plain `http` is accepted.

### Emergency access (backup codes)

When Brand Platform is unreachable, SSO users can log in to WordPress with one-time backup codes. Only backup codes are implemented: the form always submits `bp_emergency_method=backup_code`, and `verify_emergency_credentials` returns `invalid_method` for anything else. The `emergency_token` value that still appears in the log table enum, the telemetry types, the `sso-audit-log` options and the settings-page help text ("Notfall-Token … 30 Tage") is not backed by any code path.

**Generation** (`src/lib/emergency-tokens.ts`):

| Property | Value |
|----------|-------|
| Count | `WORDPRESS_SSO_BACKUP_CODE_COUNT` (default 10) |
| Code | `randomBytes(4)` as uppercase hex → 8 characters `0-9A-F` (32 bits each); displayed as `XXXX-XXXX` |
| Salt | `randomBytes(16)` hex, one per user per generation |
| Hash | PBKDF2-SHA256, 100,000 iterations, 32-byte key, hex (64 chars) |

**Triggers**:

- better-auth `user.create.after` → `generateAndSyncEmergencyCredentials` (emails the plaintext codes via `sendEmergencyCredentialsEmail`).
- After `/change-password`, `/reset-password`, `/reset-password/verify` → same function, after session invalidation.
- `POST /api/auth/emergency-credentials` from `/settings/emergency-access` → returns the plaintext codes once in the response; the email sent here (`sendEmergencyCredentialsNotificationEmail`) is a notification without codes.
- `POST /api/auth/wordpress-token` calls `checkAndRegenerateBackupCodes`, which regenerates when the user's `remainingBackupCodes` is `<= 4` (claiming the slot with a sentinel value of 99). The value is read from the Payload `users` document with a fallback of 10; no code in `src/` decrements it from WordPress usage (telemetry is advisory and does not write it).

Only `{ email, backup_code_hashes, backup_code_salt }` is sent to WordPress. The plugin stores them in `_backup_code_hashes` / `_backup_code_salt` (overwriting the previous set, which invalidates old codes). If the WordPress user does not exist yet (no SSO login so far), WordPress answers 404 and nothing is stored; regenerate codes from `/settings/emergency-access` after the first SSO login.

```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant BP as Brand Platform
  participant WP as WordPress (SSO plugin)
  Note over U,WP: While Brand Platform is online
  U->>BP: POST /api/auth/emergency-credentials
  BP->>BP: Generate codes, salt, PBKDF2 hashes
  BP->>WP: POST /emergency-credentials (email, hashes, salt) HMAC signed
  WP->>WP: Store _backup_code_hashes and _backup_code_salt
  BP-->>U: Plaintext codes, shown once
  Note over U,WP: Later, Brand Platform is unreachable
  U->>WP: GET wp-login.php
  WP->>BP: GET /api/health
  BP--xWP: timeout or non-200
  WP-->>U: Emergency form with nonce
  U->>WP: POST email + backup code
  WP->>WP: Nonce, per-IP rate limit, SSO user, not disabled
  WP->>WP: PBKDF2 hash, hash_equals against stored hashes
  WP->>WP: Blank used slot, decrement counter, write emergency_log row
  WP-->>U: Set auth cookie, redirect
  Note over WP,BP: Hourly cron once Brand Platform is reachable again
  WP->>BP: POST /api/wordpress-telemetry (events) HMAC signed
  BP->>BP: Store in sso-audit-log, email admins
```

**Verification** (`handle_emergency_login` on `login_init`):

1. Only POST requests with `bp_emergency_submit` are handled.
2. `wp_verify_nonce($_POST['bp_emergency_nonce'], 'bp_emergency_login')`; on failure the handler returns silently and WordPress continues with its normal login handling.
3. Per-IP rate limit (below). Locked out → `wp_die` 429.
4. User must exist, have `_brand_platform_sso`, and not be disabled.
5. Normalize the code (strip non-alphanumerics, uppercase), hash with `hash_pbkdf2('sha256', $code, $salt, 100000, 64)` (64 hex chars, matching Node's 32-byte output), compare against each stored hash with `hash_equals`.
6. On match the slot is blanked (`''`), so each code works once. `_remaining_backup_codes` is decremented (starting from 10 if unset). The counter is never reset when a new set arrives via `/emergency-credentials`.
7. Every attempt is written to `{prefix}brand_platform_emergency_log` (email, method, success, IP, user agent, failure reason, `synced_to_bp = 0`).
8. Success: rate-limit counter cleared, `wp_set_auth_cookie($id, true)`, `wp_safe_redirect` to `redirect_to` or `admin_url()`.

The form placeholder and hint show `XXXX-XXXX-XXXX`; actual codes have 8 characters (`XXXX-XXXX`). Dashes and spaces are ignored either way.

### Rate limiting

| Where | Key | Limit | Storage |
|-------|-----|-------|---------|
| WP emergency login | `md5(client IP)` transient `bp_emergency_limit_*` | `BRAND_PLATFORM_SSO_EMERGENCY_RATE_LIMIT` (5) failures, lockout `BRAND_PLATFORM_SSO_EMERGENCY_LOCKOUT` (900 s); each failure resets the transient TTL | WP transients |
| BP `wordpress-token`, `wp-challenge` POST, `emergency-credentials` | client IP | `RATE_LIMIT_AUTH_PER_IP` (10) per 60 s | in-memory (`rate-limiter-flexible`) |
| BP `wp-challenge` POST | client IP | failure counter, `RATE_LIMIT_AUTH_PER_USER` (5) per 15 min | in-memory |
| BP `wordpress-telemetry` | source IP, then verified `wordpress_url` | 60 per 60 s each | in-memory |

The plugin's `get_client_ip()` uses the first entry of `X-Forwarded-For`, then `X-Real-IP`, then `REMOTE_ADDR`, without checking whether the request came through a trusted proxy. If WordPress is reachable directly, a client can choose the IP the emergency limiter keys on. Brand Platform's `getClientIP()` likewise trusts `X-Forwarded-For` (it is expected to run behind Caddy). The Brand Platform limiters are per process and reset on restart.

### Telemetry and zero-trust audit

- The hourly cron (`brand_platform_send_telemetry`) runs only if telemetry is enabled **and** the availability check succeeds. It sends up to 100 unsynced rows per run (oldest first) to `POST /api/wordpress-telemetry` and marks them `synced_to_bp = 1` only on HTTP 200. Events recorded while Brand Platform is offline are delivered on a later run.
- Brand Platform verifies the HMAC, the timestamp window, both rate limits, and that `wordpress_url` has the same origin as `WORDPRESS_URL` (403 `WordPress URL mismatch` otherwise).
- Each event is stored in the `sso-audit-log` collection (`email`, `method`, `success`, `ipAddress`, `userAgent`, `failureReason`, `wordpressTimestamp`, `alertsSent: false`).
- Advisory actions only: for each email in the batch, any successful emergency login triggers an `emergency_login` alert, and 3 or more failures trigger `suspicious_activity`. Alerts go to the console and by email (`sendAdminAlertEmail`) to up to 50 users with role `admin`.
- `sso-audit-log` access: read and delete for `admin` only; create and update are denied through the API (entries are written with the Local API). Entries older than `AUDIT_LOG_RETENTION_DAYS` (default 90) are purged on roughly 2% of inserts.
- `GET /api/wordpress-sso/status` (admin only) shows the 20 newest audit entries plus the plugin's `/health` data; this backs the `/dashboard/wordpress-sso` page.

### When Brand Platform is unreachable

| Area | Behaviour |
|------|-----------|
| Availability check | `wp_remote_get(BRAND_PLATFORM_URL/api/health)` with `sslverify => true`; online only on HTTP 200. Result cached in transient `bp_health_status` for the cache TTL. On `wp-login.php` a cached `offline` result is discarded and re-checked on every page view, so recovery is detected immediately (at the cost of one request with up to the timeout per login page view). |
| Login page | Emergency form if emergency access is enabled, otherwise an offline notice with the native form. In both cases the login footer gets a "Mit lokalem Konto anmelden" link. |
| Existing WP sessions | Unaffected (WordPress auth cookies). |
| Telemetry | Queued in the local table. |
| BP → WP pushes while WP is unreachable | Each sync function logs the error and returns `{ success: false }`; there is no retry queue. User deletion in better-auth proceeds even if the WordPress call fails. |

### Session and account hygiene

- Password changes and resets on Brand Platform call `/invalidate-sessions` (destroys all WordPress sessions) and regenerate emergency codes.
- SSO users cannot change password, email or role in WordPress, and password reset is disabled for them.
- Local user creation is blocked unless explicitly allowed.
- Application passwords are only available to users with the `administrator` role, so non-admins cannot bypass SSO via REST basic auth.
- Disabled users cannot authenticate through any `authenticate`-based login (priority-30 filter) or the emergency form; an SSO login reactivates them.

### CSRF and nonces in WordPress

| Surface | Protection |
|---------|-----------|
| Emergency login form | `wp_nonce_field('bp_emergency_login', 'bp_emergency_nonce')` |
| SSO settings page | WordPress Settings API (`settings_fields('brand_platform_sso_settings')`) |
| Plugin REST endpoints | HMAC `permission_callback`, not cookies |
| `sso_token` login | The token itself (signature, 60 s expiry, single use). Note that the token is passed in the URL and therefore can appear in web server access logs and browser history until it expires. |
| User menu `/me` | `X-WP-Nonce` with `wp_rest` nonce (see below) |
| Dashboard widget refresh | `check_ajax_referer('bp_dashboard_refresh', 'nonce')` + `manage_options` |

### Threat model

| Threat | Mitigation in code | Residual |
|--------|-------------------|----------|
| Forged SSO login | HS256 HMAC over header and payload with shared secret, `hash_equals` | Anyone with the secret can mint tokens for any email and role |
| Replay of an intercepted `sso_token` | 60 s `exp`, `jti` single-use list | Check-then-write on the option is not atomic; token visible in URLs/logs during its lifetime |
| Algorithm confusion (`alg: none`) | Header `alg` is ignored, HS256 always enforced | — |
| Login as a pre-existing local WP account with the same email | — | `get_or_create_user` matches by email and applies the token's role to whatever account owns that email |
| Forged lifecycle request (delete, email change, credential overwrite) | HMAC over `email:timestamp`, ±5 min, deletion endpoints off by default, deletion limited to SSO users | Body fields are not signed and there is no nonce; rely on TLS |
| Brute force of backup codes | PBKDF2 100k, 32-bit codes, per-IP lockout (5 / 15 min), single use, failures logged and alerted | IP derived from client-supplied `X-Forwarded-For` |
| Theft of WP database | Only salted PBKDF2 hashes of backup codes are stored | Hashes of 32-bit codes are offline-brute-forceable with enough compute |
| Compromised WordPress pushing false telemetry | Telemetry stored and alerted only; never changes auth state | Telemetry `events` are not covered by the HMAC |
| SSRF via misconfigured `WORDPRESS_URL` | Protocol check (`http`/`https`) in sync and status code | Any host reachable over http(s) is allowed |
| Privilege change in WP by a local admin | Role, email, password changes blocked for SSO users | Client-side read-only fields plus server-side checks on profile update; `set_user_role` revert covers bulk changes |
| REST access bypassing SSO | Application passwords limited to administrators | Administrators can still create application passwords |
| Telemetry flooding | 60/min per IP and per verified URL | In-memory, per process |

## Brand Platform Dashboard Widget (`brand-platform-dashboard-widget`)

Files: `brand-platform-dashboard-widget.php` (bootstrap, singleton `Brand_Platform_Dashboard_Widget`), `includes/class-data-collector.php`, `includes/class-widget-renderer.php`, `assets/js/dashboard-widget.js`, `assets/css/dashboard-widget.css`, `languages/*-de_DE.po/.mo`. Text domain `brand-platform-dashboard-widget`.

### Behaviour

- Bootstraps on `plugins_loaded`. On activation it calls `deactivate_plugins` + `wp_die` if `Brand_Platform_SSO` does not exist. On every `admin_init` it shows a warning notice if the SSO plugin class is missing.
- Registers widget `bp_sso_status` ("Brand Platform SSO") on `wp_dashboard_setup`, only for users with `manage_options`, in the `normal` column with `high` priority.
- Assets are enqueued only on `index.php` (the dashboard). `wp_localize_script` passes `ajaxUrl`, `refreshNonce` and two i18n strings as `bpDashboardWidget`.
- No settings page. The gear icon (widget "configure" callback) lets each user toggle sections; the choice is stored in user meta `bp_dashboard_sections`. All four sections are visible by default.

### Sections and data sources

| Section | Source |
|---------|--------|
| Connection Status | `GET BRAND_PLATFORM_URL/api/health` (unauthenticated, same timeout constant as the SSO plugin), cached in transient `bp_dashboard_health` for `BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL` (300 s). Shows reachable/unreachable, URL, latency, plugin and WP version, error. |
| Configuration | Local constants/options: secret configured (boolean only), soft delete, telemetry, user deletion, backup code count (`BRAND_PLATFORM_SSO_BACKUP_CODE_COUNT` or option `brand_platform_sso_backup_code_count`, default 10, display only) |
| User Sync | SQL on `usermeta`: number of users with `_brand_platform_sso = '1'`, sum of `_remaining_backup_codes`, emergency access flag |
| Audit Log | Last 10 rows of `{prefix}brand_platform_emergency_log` (returns empty if the table does not exist). Method is always labelled "Backup Code". All values are output with `esc_html`. |

The Refresh button POSTs `action=bp_dashboard_refresh` to `admin-ajax.php`; the handler checks the nonce and `manage_options`, deletes the transient, and returns freshly rendered HTML. The transient is also deleted whenever the SSO plugin's hourly telemetry event runs.

> The configuration and user-sync sections read option names prefixed `brand_platform_sso_` (`brand_platform_sso_soft_delete`, `brand_platform_sso_telemetry_enabled`, `brand_platform_sso_enable_user_deletion`, `brand_platform_sso_emergency_access`) and the constant `BRAND_PLATFORM_SSO_ENABLE_EMERGENCY_ACCESS`. The SSO plugin stores its options without that prefix and uses `BRAND_PLATFORM_SSO_EMERGENCY_ACCESS`. When settings are made through the SSO settings page rather than constants (and for emergency access in all cases), the widget shows its own defaults instead of the effective values. The authoritative values are in the SSO plugin's `/health` response shown on Brand Platform's `/dashboard/wordpress-sso`.

## Brand Platform User Menu (`brand-platform-user-menu`)

Files: `brand-platform-user-menu.php`, `includes/class-settings.php`, `includes/class-menu-meta-box.php`, `includes/class-menu-renderer.php`, `includes/class-rest-api.php`, `assets/js/user-menu.js`, `assets/css/user-menu.css`. Text domain `brand-platform-user-menu`. Independent of the SSO plugin, but designed for SSO users.

### Configuration

**Settings → Brand Platform Menu** (`options-general.php?page=bpum-settings`, `manage_options`):

| Option | Sanitizer | Default | Effect |
|--------|-----------|---------|--------|
| `bpum_platform_url` | `esc_url_raw` | `''` | Brand Platform URL. If empty, falls back to the `BRAND_PLATFORM_URL` constant. Note the precedence is option first, constant second (the reverse of the SSO plugin). |
| `bpum_login_button_text` | `sanitize_text_field` | `Login` | Logged-out button label |
| `bpum_hide_admin_bar_account` | `rest_sanitize_boolean` | `false` | Removes the `my-account` node from the admin bar on the front end |

**Menu item**: Appearance → Menus → "Brand Platform Account" box → check "Account Menu" → Add to Menu. This adds a custom link with URL `#brand-platform-user-menu` and CSS class `bp-user-menu-item`; either marker identifies the item.

### Cache-safe rendering

```mermaid
sequenceDiagram
  participant B as Browser
  participant C as Page cache / CDN
  participant WP as WordPress
  B->>C: GET page
  C-->>B: Cached HTML with neutral skeleton (no user data)
  B->>WP: GET /wp-json/brand-platform-user-menu/v1/me (cookies + X-WP-Nonce)
  WP-->>B: JSON user state, Cache-Control no-store, private
  B->>B: Render login button or avatar dropdown
```

- `walker_nav_menu_start_el` replaces the placeholder item with `<div class="bp-user-menu" data-bp-user-menu data-rest-url=… data-login-text=… data-platform-url=…>` containing only a skeleton. The server HTML contains no user-specific data and can be cached.
- `user-menu.js` (deferred, footer) fetches `/me` with `credentials: 'same-origin'` and `X-WP-Nonce` from `bpumData.nonce` (`wp_create_nonce('wp_rest')`, emitted by `wp_localize_script`).
- `GET /wp-json/brand-platform-user-menu/v1/me` has `permission_callback => '__return_true'` and returns data only about the current cookie-authenticated user. Responses carry `Cache-Control: no-store, no-cache, must-revalidate, private` and `Pragma: no-cache`.
  - Logged out: `{ logged_in: false, login_url }`, where `login_url = wp_login_url(<Referer or home_url()>)`.
  - Logged in: `display_name`, `email`, `initials`, `role`, `role_label` (`administrator` → Admin, `editor` → Creator, `subscriber` → Viewer, others capitalized), `is_admin`, `is_local` (true when `_brand_platform_user_id` meta is absent), `dashboard_url` (`/dashboard` for administrators, platform root otherwise), `change_password_url` (`/settings/password`), `two_factor_url` (`/settings/two-factor`), `emergency_url` (`/settings/emergency-access`), `logout_url` (`wp_logout_url(...)`, which contains WordPress's logout nonce). Platform links are omitted when no platform URL is configured.
- If the fetch fails or returns non-2xx, the JS renders a login button whose `href` is `#`.
- User-provided strings are inserted with `textContent`; labels passed through `innerHTML` are escaped with an `escapeHtml` helper. Platform links open with `target="_blank" rel="noopener"`.
- The dropdown supports click, Escape, arrow keys, Tab-to-close and outside-click, with `aria-expanded`/`aria-hidden`/`role="menu"`.

Cache caveat: the REST nonce is part of the page HTML. WordPress core treats a cookie-authenticated REST request without a nonce as logged out and rejects one with an invalid nonce (403), which the JS turns into the `#` login link. Serving a cached page that embeds a nonce minted for a different logged-in session to a logged-in user therefore shows the fallback button.

## Troubleshooting

### SSO login

| Symptom | Cause in code | Fix |
|---------|---------------|-----|
| "SSO-Geheimnis nicht konfiguriert" | `validate_token` found no secret | Define `BRAND_PLATFORM_SSO_SECRET` or set the option |
| "Ungültige Token-Signatur" | HMAC mismatch | `BRAND_PLATFORM_SSO_SECRET` must equal `WORDPRESS_SSO_SECRET` byte for byte |
| "Token ist abgelaufen" | `exp` passed (60 s) | Check clock sync (NTP) on both hosts; slow redirects |
| "Dieser Anmelde-Token wurde bereits verwendet." | `jti` already in `brand_platform_used_tokens` | Reload or back-button reuse; start the login again from WordPress |
| "Erforderliches Feld fehlt: …" | Token without `sub`/`email`/`role`/`jti` | Token not issued by `/api/auth/wordpress-token` |
| Brand Platform login page shows the two-factor error | `/api/auth/wordpress-token` returned 403 `requiresTwoFactor` for `admin`/`sub-admin`/`creator` without TOTP | Enable 2FA at `/settings/two-factor` |
| `403 Feature disabled` from Brand Platform | `wordpressSsoEnabled` off in PlatformSettings | Enable it in the admin global |
| `500 SSO not configured` / `WordPress SSO not configured` | `WORDPRESS_SSO_SECRET` missing or `WORDPRESS_URL` missing/not `http(s)` | Fix env and restart; the server logs `WORDPRESS_URL is not set or not a valid http(s) URL; WordPress SSO disabled` once |
| `429 Too many requests` | 10 auth requests per minute per IP | Wait; behind a proxy make sure `X-Forwarded-For` is set so users do not share one bucket |
| SSO user gets wrong WP role | Role mapping table above; `sub-admin` becomes `subscriber` | Expected behaviour |
| Role change in WP is reverted / "Rolle wird über Brand Platform verwaltet" | `block_bulk_role_change`, `block_profile_changes_for_sso` | Change the role in Brand Platform, then log in via SSO again |

### Emergency login

| Symptom | Cause | Fix |
|---------|-------|-----|
| "Keine Backup-Codes konfiguriert." | No `_backup_code_hashes`/`_backup_code_salt` for the user | The WP user did not exist when codes were generated (sync got 404). Regenerate at `/settings/emergency-access` |
| "Ungültiger Backup-Code." | No hash matched; codes are single use and replaced on every regeneration | Use a code from the latest set |
| "Notfall-Anmeldung nur für SSO-Benutzer verfügbar." | User lacks `_brand_platform_sso` | Local users use the native form (`?show_wp_form=1`) |
| "Dieses Konto wurde deaktiviert." | `_brand_platform_sso_disabled` set | Reactivate in Brand Platform or log in via SSO once it is reachable |
| "Zu viele fehlgeschlagene Anmeldeversuche…" (429) | Per-IP limit reached | Wait for the lockout; check that the IP seen by WordPress is the real client IP |
| Form submit just reloads the login page | Nonce check failed (stale page) and the handler returned silently | Reload `wp-login.php` and retry |
| Emergency form never appears | Brand Platform reported online (cached up to `BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL` outside the login page) or emergency access disabled | Use `wp-login.php?emergency=1` while online; check the setting |

### Server-to-server

| Symptom | Cause | Fix |
|---------|-------|-----|
| Status page: `HTTP 401` | `missing_signature`, `expired_signature` (clock skew > 5 min) or `invalid_signature` | Sync clocks, compare secrets |
| Status page: `HTTP 404` | REST route not found (plugin inactive or `/wp-json/` not reachable) | Activate the plugin, check `/wp-json/` |
| Status page: `HTTP 500` | `config_error` (secret missing on WP) | Configure the secret |
| Status page: error string, `reachable: false` | Network error or 5 s timeout | Firewall, DNS, TLS |
| `[WordPress Sync] … 401` in Brand Platform logs | `missing_signature` (the plugin source notes that LiteSpeed/FastCGI on Hostinger strips custom `X-` headers before PHP; only `/health` was moved to query parameters, the other routes still use headers), `expired_signature`, or `invalid_signature` | Make the hosting stack forward `X-SSO-Signature`/`X-SSO-Timestamp`; sync clocks; compare secrets |
| Deletion has no effect | `/delete-user` is only registered when user deletion is enabled; otherwise the call returns 404, which Brand Platform logs as `not_found` | Enable user deletion in WP |
| `Email already exists in WordPress` | `/update-email` returned 409 | Resolve the duplicate WP account |
| Telemetry missing in `sso-audit-log` | Telemetry disabled, Brand Platform offline at cron time, WP cron not running, or BP returned 401/403/429 | Check `brand_platform_send_telemetry` is scheduled, WP cron runs, `WORDPRESS_URL` origin equals WordPress `home_url()` |
| Telemetry `403 WordPress URL mismatch` | `wordpress_url` (`home_url()`) origin differs from `WORDPRESS_URL` | Align scheme/host/port |

### Dashboard widget and user menu

| Symptom | Cause | Fix |
|---------|-------|-----|
| Widget activation fails with "requires the Brand Platform SSO plugin" | SSO plugin not active | Activate SSO first |
| Widget not visible | Only shown to users with `manage_options` | — |
| Widget shows settings that differ from the SSO settings page | Option/constant name mismatch described above | Configure via `wp-config.php` constants, or check `/dashboard/wordpress-sso` on Brand Platform |
| "Refresh failed. Please try again." | AJAX nonce expired or user lacks `manage_options` | Reload the dashboard |
| Menu shows only a grey circle | `user-menu.js` not loaded or `/me` never answered | Check the script is enqueued and `/wp-json/` is reachable |
| Menu shows a login button pointing to `#` | `/me` failed (non-2xx, e.g. invalid nonce from a cached page) | Exclude logged-in users from page caching, or purge the cache |
| No Dashboard/Brand Platform/2FA links in dropdown | No platform URL (option empty and `BRAND_PLATFORM_URL` undefined) | Set either |

### Build

| Symptom | Fix |
|---------|-----|
| `Error: Version mismatch! Header=…, Constant=…` | Bump both the plugin header `Version:` and the version constant |
| `grep: invalid option -- 'P'` | Install GNU grep (macOS: `brew install grep` and put it on `PATH`) |
| `sha256sum -c` reports `FAILED` | ZIP was rebuilt without committing the new `.sha256`, or the file is corrupted; rebuild and commit both |

The user-menu source tree contains a tracked file `includes/brand-platform-user-menu.zip`; the build script does not exclude `*.zip`, so the committed `brand-platform-user-menu.zip` contains this nested ZIP.
