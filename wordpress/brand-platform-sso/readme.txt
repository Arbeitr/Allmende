=== Brand Platform SSO ===
Contributors: brandplatform
Tags: sso, single-sign-on, authentication, better-auth, 2fa, emergency-access
Requires at least: 5.0
Tested up to: 6.4
Requires PHP: 8.2
Stable tag: 2.6.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Single Sign-On Integration mit Brand Platform über better-auth mit Zwei-Faktor-Authentifizierung und Notfall-Zugang.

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
* Zwei-Faktor-Authentifizierung (2FA) Unterstützung
* Notfall-Zugang wenn Brand Platform offline ist
* Passwort-Blockierung für SSO-Benutzer
* E-Mail-Änderungen nur über Brand Platform für SSO-Benutzer
* Zentrale Benutzerverwaltung (Erstellung/Bearbeitung über Brand Platform)
* Automatische E-Mail-Synchronisation von Brand Platform
* Session-Invalidierung bei Passwortänderung
* Telemetrie und Audit-Logging
* Anwendungspasswörter nur für Administratoren (verhindert REST-API-Zugang ohne SSO)

**Sicherheitsmodell (Zero-Trust):**

* Brand Platform ist die einzige Quelle der Wahrheit für Authentifizierung
* WordPress vertraut Brand Platform, aber nicht umgekehrt
* Passwortänderungen in WordPress sind für SSO-Benutzer blockiert
* Telemetrie ist nur beratend und kann Authentifizierung nicht beeinflussen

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
// Erforderliche Einstellungen
define('BRAND_PLATFORM_URL', 'http://localhost:3000');
define('BRAND_PLATFORM_SSO_SECRET', 'ihr-gemeinsames-geheimnis-hier');

// Benutzer-Synchronisation (optional)
define('BRAND_PLATFORM_SSO_ENABLE_USER_DELETION', true);
define('BRAND_PLATFORM_SSO_SOFT_DELETE', true);
define('BRAND_PLATFORM_SSO_FALLBACK_USER_ID', 1);

// Zentrale Benutzerverwaltung (optional)
// Ermöglicht Administratoren lokale WordPress-Benutzer zu erstellen (Standard: false)
define('BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS', false);

// Notfall-Zugang (optional)
define('BRAND_PLATFORM_SSO_EMERGENCY_ACCESS', true);
define('BRAND_PLATFORM_SSO_TELEMETRY_ENABLED', true);

// Performance-Einstellungen (optional)
define('BRAND_PLATFORM_SSO_HEALTH_CHECK_TIMEOUT', 3);
define('BRAND_PLATFORM_SSO_HEALTH_CACHE_TTL', 300);
define('BRAND_PLATFORM_SSO_EMERGENCY_RATE_LIMIT', 5);
define('BRAND_PLATFORM_SSO_EMERGENCY_LOCKOUT', 900);
```

**Wichtig:** Das SSO-Geheimnis muss mit der Umgebungsvariable `WORDPRESS_SSO_SECRET` 
in Ihrer Brand Platform Konfiguration übereinstimmen.

== Häufig gestellte Fragen ==

= Wie funktioniert das SSO? =

1. Benutzer meldet sich bei Brand Platform an (inkl. 2FA wenn aktiviert)
2. Benutzer klickt "Bei WordPress anmelden" oder wird weitergeleitet
3. Brand Platform generiert einen kurzlebigen JWT-Token
4. WordPress validiert den Token und erstellt eine Sitzung
5. Benutzer wird automatisch angemeldet

= Was passiert wenn Brand Platform offline ist? =

Wenn Brand Platform nicht erreichbar ist, wird automatisch das Notfall-Anmeldeformular
angezeigt. Benutzer können sich mit einem Notfall-Token oder Backup-Code anmelden.
Diese Zugangsdaten werden von Brand Platform als sichere Hashes synchronisiert.

= Ist es sicher? =

Ja. Das Plugin verwendet:
- HS256-signierte JWT-Token
- 60-Sekunden Token-Ablauf
- Einmal-Token (Replay-Angriff-Prävention)
- Shared-Secret-Authentifizierung
- PBKDF2-gehashte Backup-Codes (100.000 Iterationen)
- Rate-Limiting für Notfall-Anmeldungen
- Audit-Logging aller Notfall-Zugriffe

= Können Benutzer ihre Passwörter in WordPress ändern? =

Nein. Für SSO-Benutzer sind Passwortänderungen in WordPress blockiert.
Alle Zugangsdaten werden ausschließlich über Brand Platform verwaltet.

= Was ist die Telemetrie? =

Wenn aktiviert, werden Notfall-Anmeldeversuche (erfolgreich und fehlgeschlagen) an
Brand Platform gemeldet. Diese Daten sind nur beratend und dienen dem Audit-Logging.
Die Telemetrie kann niemals Authentifizierungsentscheidungen in Brand Platform beeinflussen.

= Können Benutzer sich noch direkt bei WordPress anmelden? =

Ja, das Standard-WordPress-Anmeldeformular ist weiterhin für Nicht-SSO-Benutzer verfügbar.
SSO-Benutzer können sich über Notfall-Zugangsdaten anmelden wenn nötig.

== Changelog ==

= 2.6.0 =
* Fix: Notfall-Telemetrie wird über die gesendete wordpress_url signiert (wurde zuvor von der Plattform abgelehnt)
* Push-Endpunkte akzeptieren ?sig=&ts= Query-Parameter (X-SSO-Header als Fallback)
* sub-admin wird auf die WordPress-Rolle Editor abgebildet
* Optionale Konstante BRAND_PLATFORM_SSO_SECRET_PREVIOUS für die Secret-Rotation
* Leere Backup-Code-Liste widerruft alle Backup-Codes eines Benutzers

= 2.5.7 =
* Mindestanforderung PHP 8.2 (PHP 7.x/8.1 sind EOL und von CVE-2026-109618/109619 betroffen)

= 2.5.6 =
* Fix: HMAC-Signatur wird als Query-Parameter (?sig=&ts=) übermittelt statt als X-SSO-Header (LiteSpeed/FastCGI auf Hostinger entfernt benutzerdefinierte Header vor PHP)

= 2.5.5 =
* Notfall-Token-System entfernt – nur Backup-Codes bleiben für Offline-Anmeldung
* Notfall-Anmeldeformular zeigt nur noch Backup-Code-Eingabe (kein Methoden-Auswahl-Dropdown)
* Methoden-Wechsel-JavaScript entfernt

= 2.5.4 =
* Health-Check-Endpoint wechselt zu POST (behebt 401-Fehler bei Varnish/LiteSpeed + FastCGI)

= 2.5.3 =
* Health-Check-Endpoint nutzt Authorization: Bearer Header statt X-SSO-* Header

= 2.5.2 =
* Mehrfachaktionen und Rolle-ändern-Steuerungen auf der Benutzerliste ausgeblendet (Verwaltung über Brand Platform)

= 2.5.1 =
* Fix: Login-Seite zeigt keinen weißen Bildschirm mehr wenn Brand Platform offline ist
* Notfall-Anmeldeformular wird korrekt innerhalb des WP-Login-Formulars gerendert (kein verschachteltes Formular)
* Offline-Hinweis mit WP-Login-Fallback wenn Notfallzugang deaktiviert ist
* "Mit lokalem Konto anmelden"-Link neben "Passwort vergessen?" wenn offline
* Health-Check-Cache wird auf der Login-Seite umgangen wenn Status offline ist (sofortige Erkennung)
* JS-Whitelist für Notfall-Container verhindert Ausblenden während Cache-Übergang

= 2.5.0 =
* Health-Endpoint gibt verbleibende Backup-Codes und aktive Notfall-Tokens zurück
* Dashboard zeigt aggregierte Notfall-Zugangsdaten pro SSO-Benutzer

= 2.4.0 =
* Health-Endpoint gibt zusätzlich Telemetrie-, Benutzer-Löschung- und Soft-Delete-Status zurück
* SSO-Benutzeranzahl-Abfrage korrigiert (meta_key _brand_platform_sso statt _brand_platform_origin)
* Notfallzugang-Status nutzt korrekt die gespeicherte Einstellung statt Inline-Logik

= 2.3.1 =
* Fix: Health-Check-Endpoint wird nun immer registriert (war fälschlich durch die Benutzer-Löschung-Einstellung blockiert)

= 2.3.0 =
* HMAC-authentifizierter Health-Check-Endpoint (GET /wp-json/brand-platform-sso/v1/health)
* Gibt Plugin-Version, WordPress-Version, Anzahl SSO-Benutzer und Notfallzugang-Status zurück

= 2.2.0 =
* Anwendungspasswörter für Nicht-Administratoren deaktiviert (erzwingt SSO-Authentifizierung)
* Info-Hinweis auf der Profilseite für Nicht-Admins über die Einschränkung

= 2.1.1 =
* Neue "Herkunft"-Spalte in der Benutzertabelle zeigt Brand Platform / Lokal Status
* Rollen-Änderungen für Brand Platform-Benutzer blockiert (Dropdown deaktiviert)
* Bulk-Rollen-Änderungen für Brand Platform-Benutzer werden verhindert
* Validierung verhindert Rollen-Änderungen auch bei direkten POST-Anfragen

= 2.1.0 =
* Zentrale Benutzerverwaltung: user-new.php blockiert (BRAND_PLATFORM_SSO_ALLOW_LOCAL_USERS zum Überschreiben)
* E-Mail-Änderungen für SSO-Benutzer blockiert auf profile.php
* E-Mail-Synchronisation von Brand Platform via REST-Endpoint /update-email
* Passwort-Reset-Link auf users.php für SSO-Benutzer ausgeblendet
* Info-Banner auf users.php mit Link zu Brand Platform
* "Neuen Benutzer hinzufügen" Menüpunkt wird ausgeblendet wenn lokale Benutzer deaktiviert

= 2.0.0 =
* Notfall-Zugang: Anmeldung wenn Brand Platform offline ist
* Notfall-Token und Backup-Codes mit sicherer Hash-Speicherung
* Passwort-Blockierung für SSO-Benutzer
* Session-Invalidierung bei Passwortänderung in Brand Platform
* Health-Check mit Caching für Brand Platform Verfügbarkeit
* Rate-Limiting für Notfall-Anmeldungen (5 Versuche, 15 Min. Sperre)
* Audit-Logging aller Notfall-Zugriffsversuche
* Telemetrie-Push an Brand Platform (beratend)
* Neue REST-Endpoints: /emergency-credentials, /invalidate-sessions
* Neue Admin-Einstellungen für Notfall-Zugang und Telemetrie
* Automatische Datenbank-Tabelle für Audit-Logs bei Aktivierung

= 1.5.0 =
* Benutzer-Synchronisation: Löschung und Deaktivierung von SSO-Benutzern
* Hard-Delete: Benutzer vollständig löschen, Inhalte an Fallback-Admin übertragen
* Soft-Delete: Benutzer deaktivieren statt löschen (Login blockiert)
* Automatische Reaktivierung bei erneutem SSO-Login
* REST-Endpoints: /delete-user, /reactivate-user
* HMAC-SHA256 signierte Webhooks für sichere Kommunikation
* Admin-Einstellungen für Löschungs-Modus und Fallback-Benutzer
* Neue Hooks: brand_platform_sso_user_deleted, brand_platform_sso_user_disabled, brand_platform_sso_user_reactivated

= 1.0.0 =
* Erste Veröffentlichung
* JWT-Token-Validierung
* Benutzererstellung und Rollenzuordnung
* Admin-Einstellungsseite
* Login-Formular-Integration

== Upgrade Notice ==

= 2.0.0 =
Großes Sicherheits-Update mit Notfall-Zugang, Session-Management und Audit-Logging.
Bei der Aktivierung wird automatisch eine Datenbank-Tabelle für Audit-Logs erstellt.

= 1.5.0 =
Benutzer-Synchronisation hinzugefügt. SSO-Benutzer können nun bei Löschung in Brand Platform
automatisch in WordPress gelöscht oder deaktiviert werden. Feature muss explizit aktiviert werden.

= 1.0.0 =
Erste Veröffentlichung des Brand Platform SSO Plugins.
