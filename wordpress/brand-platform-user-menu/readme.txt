=== Brand Platform User Menu ===
Contributors: brandplatform
Tags: login, logout, user menu, avatar, navigation
Requires at least: 6.0
Tested up to: 6.8
Requires PHP: 8.2
Stable tag: 1.5.1
License: GPLv2 or later

Adds a Brand Platform-styled login/logout button with avatar dropdown to WordPress navigation menus.

== Description ==

Brand Platform User Menu adds a login/logout element to any WordPress navigation menu. It displays:

* **Logged out**: A styled "Login" button that directs users to the WordPress login page (where the Brand Platform SSO button is available if the SSO plugin is active).
* **Logged in**: A circular avatar with the user's initials that opens a dropdown menu containing:
  * User name with role badge (Admin, Creator, Viewer, or WordPress role name)
  * Email address
  * Link to Brand Platform Dashboard (admins) or Brand Platform home (other roles)
  * Link to change password settings
  * Link to 2FA settings
  * Link to Notfallzugang (emergency access)
  * Logout button

**Cache-safe**: Uses JavaScript-based rendering so full-page caching plugins (WP Super Cache, W3 Total Cache, LiteSpeed, Cloudflare, etc.) work correctly.

**Theme compatible**: Works with any theme including Blocksy Free. Uses standard WordPress menu APIs.

**SSO integration**: Automatically detects the Brand Platform SSO plugin's URL configuration. Works standalone too.

== Installation ==

1. Upload the `brand-platform-user-menu` folder to `/wp-content/plugins/`
2. Activate the plugin through the Plugins menu
3. Go to **Appearance → Menus**
4. Find the **"Brand Platform Account"** meta box in the left sidebar
5. Check **"Account Menu"** and click **"Add to Menu"**
6. Drag the menu item to your desired position and save
7. Optionally configure the Brand Platform URL under **Settings → Brand Platform Menu**

= Blocksy Theme Setup =

The plugin works with Blocksy Free's Header Builder:

1. In **Customize → Header Builder**, add a "Menu" element
2. Assign the menu that contains the "Brand Platform Account" item
3. For mobile: add the item to your mobile menu location as well

= Without SSO Plugin =

If you're not using the Brand Platform SSO plugin, go to **Settings → Brand Platform Menu** and enter your Brand Platform URL manually.

== Frequently Asked Questions ==

= Does this work with page caching plugins? =

Yes. The plugin renders a neutral placeholder on the server (fully cacheable), then JavaScript fetches the user state from a REST endpoint. This works with any caching solution.

= Does this require the Brand Platform SSO plugin? =

No. It works standalone. If the SSO plugin is active, the Brand Platform URL is auto-detected. Otherwise, configure it manually in Settings.

= What roles are shown in the badge? =

* WordPress `administrator` → "Admin" (purple badge)
* WordPress `editor` → "Creator" (blue badge)
* WordPress `subscriber` → "Viewer" (gray badge)
* Other roles display their WordPress role name

= Does it support dark mode? =

Yes. It supports both `prefers-color-scheme: dark` and Blocksy's `[data-theme="dark"]` attribute.

== Changelog ==

= 1.5.1 =
* Requires PHP 8.2+ (PHP 7.x/8.1 are EOL and affected by CVE-2026-109618/109619)

= 1.5.0 =
* Added "Change Password" link to user dropdown menu
* Links to Brand Platform password settings page (/settings/password)

= 1.4.0 =
* Added "Local" badge for WordPress-only accounts not linked via Brand Platform SSO
* Moved role badge and extra badges into a dedicated badges row below name/email
* Added visual divider between user info and badges row

= 1.3.0 =
* Role badge now displayed inline next to user name (right-aligned)
* Replaced dashboard icon with home icon
* Replaced emergency access icon with alert-triangle

= 1.2.0 =
* Added 2FA link to dropdown menu (links to Brand Platform 2FA settings)
* Added Notfallzugang link to dropdown menu (links to Brand Platform emergency access)

= 1.1.0 =
* Added settings checkbox to hide WordPress admin bar "My Account" menu on the frontend

= 1.0.1 =
* Fixed authentication: added X-WP-Nonce header for WordPress REST API cookie auth

= 1.0.0 =
* Initial release
* Cache-safe JS-based user menu rendering
* Custom nav menu meta box for easy setup
* Brand Platform-styled avatar dropdown
* Role badge display with Brand Platform terminology
* Dark mode support (prefers-color-scheme + Blocksy)
* Full keyboard accessibility (arrow keys, Escape, focus trap)
* Settings page with auto-detection of SSO plugin URL
* Responsive design with mobile bottom-sheet
