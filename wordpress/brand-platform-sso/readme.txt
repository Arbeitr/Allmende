=== Brand Platform SSO ===
Contributors: brandplatform
Tags: sso, single-sign-on, authentication, better-auth
Requires at least: 5.0
Tested up to: 6.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Single Sign-On integration with Brand Platform using better-auth.

== Description ==

This plugin enables Single Sign-On (SSO) between WordPress and Brand Platform.
Users can log in once to Brand Platform and automatically access WordPress
without entering credentials again.

**Features:**

* Secure JWT-based authentication
* Automatic user creation and role mapping
* Single-use tokens prevent replay attacks
* "Login with Brand Platform" button on wp-login.php
* Admin settings page for configuration

**Role Mapping:**

* admin → administrator
* creator → editor
* viewer → subscriber

== Installation ==

1. Upload the `brand-platform-sso` folder to `/wp-content/plugins/`
2. Activate the plugin through the 'Plugins' menu in WordPress
3. Configure via Settings > Brand Platform SSO or wp-config.php

**Recommended: Configure via wp-config.php**

Add these lines to your wp-config.php (before "That's all, stop editing!"):

```php
define('BRAND_PLATFORM_URL', 'http://localhost:3000');
define('BRAND_PLATFORM_SSO_SECRET', 'your-shared-secret-here');
```

**Important:** The SSO secret must match the `WORDPRESS_SSO_SECRET` 
environment variable in your Brand Platform configuration.

== Frequently Asked Questions ==

= How does the SSO work? =

1. User logs into Brand Platform
2. User clicks "Login to WordPress" or is redirected
3. Brand Platform generates a short-lived JWT token
4. WordPress validates the token and creates a session
5. User is logged in automatically

= Is it secure? =

Yes. The plugin uses:
- HS256-signed JWT tokens
- 60-second token expiry
- Single-use tokens (replay attack prevention)
- Shared secret authentication

= Can users still log in directly to WordPress? =

Yes, the standard WordPress login form is still available.
The SSO button is added alongside the regular login form.

== Changelog ==

= 1.0.0 =
* Initial release
* JWT token validation
* User creation and role mapping
* Admin settings page
* Login form integration

== Upgrade Notice ==

= 1.0.0 =
Initial release of Brand Platform SSO plugin.
