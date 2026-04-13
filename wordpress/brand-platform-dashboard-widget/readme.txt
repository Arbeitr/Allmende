=== Brand Platform Dashboard Widget ===
Contributors: brand-platform
Tags: dashboard, sso, brand-platform, widget
Requires at least: 6.0
Tested up to: 6.9
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPL-2.0+

Adds a WordPress dashboard widget showing Brand Platform SSO status, configuration, user sync stats, and emergency login audit log.

== Description ==

This plugin adds a dashboard widget to the WordPress admin that mirrors the Brand Platform's SSO admin view. It provides administrators with an at-a-glance overview of:

* **Connection Status** – Whether the Brand Platform is reachable, latency, plugin version, WordPress version.
* **Configuration** – SSO secret status, soft delete, telemetry, user deletion, emergency token validity, backup code count.
* **User Sync** – Local and remote SSO user counts, remaining backup codes, active emergency tokens, emergency access status.
* **Audit Log** – Last 10 emergency login events (email, method, result, IP, timestamp).

Data is gathered from local WordPress data (instant) and a cached health check to the Brand Platform (refreshed every 5 minutes by default).

**Requires:** Brand Platform SSO plugin must be active.

== Features ==

* Configurable sections – toggle visibility per-user via the widget's gear icon
* AJAX refresh – re-fetch health data without reloading the page
* Automatic cache invalidation – health cache is cleared when SSO telemetry events are sent
* German translations included
* Dark mode support

== Installation ==

1. Ensure the **Brand Platform SSO** plugin is installed and active.
2. Upload the plugin zip via **Plugins → Add New → Upload Plugin**.
3. Activate the plugin.
4. The widget appears on the WordPress Dashboard (right column, top).

== Frequently Asked Questions ==

= What happens if I deactivate the SSO plugin? =

The widget will show a notice indicating that the SSO plugin is required. It will not cause errors.

= Can I control which sections appear? =

Yes. Click the gear icon on the widget header (or use the Configure link) to toggle individual sections. Preferences are stored per-user.

= How often is the connection health data refreshed? =

By default every 5 minutes. You can change this via the `BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL` constant in `wp-config.php` (value in seconds).

== Changelog ==

= 1.0.0 =
* Initial release
* Dashboard widget with 4 configurable sections
* AJAX refresh button
* Per-user section visibility preferences
* Cache invalidation on telemetry events
* German (de_DE) translations
* Dark mode support
