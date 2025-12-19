=== Brand Platform SSO ===
Contributors: brandplatform
Tags: sso, single-sign-on, authentication, better-auth
Requires at least: 5.0
Tested up to: 6.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Single Sign-On Integration mit Brand Platform über better-auth.

== Beschreibung ==

Dieses Plugin ermöglicht Single Sign-On (SSO) zwischen WordPress und Brand Platform.
Benutzer können sich einmal bei Brand Platform anmelden und automatisch auf WordPress
zugreifen, ohne erneut Anmeldedaten einzugeben.

**Funktionen:**

* Sichere JWT-basierte Authentifizierung
* Automatische Benutzererstellung und Rollenzuordnung
* Einmal-Token verhindern Replay-Angriffe
* "Mit Brand Platform fortfahren"-Schaltfläche auf wp-login.php
* Admin-Einstellungsseite zur Konfiguration

**Rollenzuordnung:**

* admin → administrator
* creator → editor
* viewer → subscriber

== Installation ==

1. Laden Sie den Ordner `brand-platform-sso` nach `/wp-content/plugins/` hoch
2. Aktivieren Sie das Plugin über das 'Plugins'-Menü in WordPress
3. Konfigurieren Sie über Einstellungen > Brand Platform SSO oder wp-config.php

**Empfohlen: Konfiguration über wp-config.php**

Fügen Sie diese Zeilen zu Ihrer wp-config.php hinzu (vor "Das war's, Schluss mit dem Bearbeiten!"):

```php
define('BRAND_PLATFORM_URL', 'http://localhost:3000');
define('BRAND_PLATFORM_SSO_SECRET', 'ihr-gemeinsames-geheimnis-hier');
```

**Wichtig:** Das SSO-Geheimnis muss mit der Umgebungsvariable `WORDPRESS_SSO_SECRET` 
in Ihrer Brand Platform Konfiguration übereinstimmen.

== Häufig gestellte Fragen ==

= Wie funktioniert das SSO? =

1. Benutzer meldet sich bei Brand Platform an
2. Benutzer klickt "Bei WordPress anmelden" oder wird weitergeleitet
3. Brand Platform generiert einen kurzlebigen JWT-Token
4. WordPress validiert den Token und erstellt eine Sitzung
5. Benutzer wird automatisch angemeldet

= Ist es sicher? =

Ja. Das Plugin verwendet:
- HS256-signierte JWT-Token
- 60-Sekunden Token-Ablauf
- Einmal-Token (Replay-Angriff-Prävention)
- Shared-Secret-Authentifizierung

= Können Benutzer sich noch direkt bei WordPress anmelden? =

Ja, das Standard-WordPress-Anmeldeformular ist weiterhin verfügbar.
Die SSO-Schaltfläche wird neben dem regulären Anmeldeformular hinzugefügt.

== Changelog ==

= 1.0.0 =
* Erste Veröffentlichung
* JWT-Token-Validierung
* Benutzererstellung und Rollenzuordnung
* Admin-Einstellungsseite
* Login-Formular-Integration

== Upgrade Notice ==

= 1.0.0 =
Erste Veröffentlichung des Brand Platform SSO Plugins.
