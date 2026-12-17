=== Brand Platform Dashboard Widget ===
Contributors: brand-platform
Tags: dashboard, sso, brand-platform, widget
Requires at least: 6.0
Tested up to: 6.9
Requires PHP: 8.2
Stable tag: 1.0.8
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

= 1.0.8 =
* Fix: Widget liest die Einstellungsnamen des SSO-Plugins (brand_platform_soft_delete, _telemetry_enabled, _enable_user_deletion, _emergency_access, Konstante BRAND_PLATFORM_SSO_EMERGENCY_ACCESS) statt immer Standardwerte anzuzeigen

= 1.0.7 =
* Mindestanforderung PHP 8.2 (PHP 7.x/8.1 sind EOL und von CVE-2026-109618/109619 betroffen)

= 1.0.6 =
* Notfall-Token-Zeilen entfernt: "Emergency Token Validity" aus Konfiguration, "Active Emergency Tokens" aus User-Sync
* Audit-Log zeigt immer "Backup Code" (kein Emergency-Token-Label mehr)
* DB-Abfrage für aktive Notfall-Tokens aus dem Data Collector entfernt

= 1.0.5 =
* Fix: Health check now pings correct Brand Platform `/api/health` endpoint (was incorrectly calling WordPress REST path on Brand Platform URL)
* Connection status now shows local plugin version and WordPress version instead of remote values
* Removed unused remote SSO user count from User Sync section (local count is authoritative)

= 1.0.4 =
* Changed default widget position from right column (side) to left column (normal) with high priority

= 1.0.3 =
* Replaced AJAX section toggle with standard WordPress configure form (gear icon → checkboxes → Submit)
* Added "Choose which sections to display" description in configure panel
* Removed unused AJAX toggle endpoint and JS code

= 1.0.2 =
* Added configurable section visibility per-user via widget configure panel
* Users can hide/show Connection Status, Configuration, User Sync, and Audit Log independently

= 1.0.1 =
* Code formatting cleanup

= 1.0.0 =
* Initial release
* Dashboard widget with 4 sections: Connection Status, Configuration, User Sync, Audit Log
* AJAX refresh button with loading spinner
* Cached Brand Platform health check (default 5 min TTL)
* Automatic cache invalidation on telemetry events
* German (de_DE) translations
* Dark mode support
* Dependency check: requires Brand Platform SSO plugin
