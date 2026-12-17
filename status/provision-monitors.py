#!/usr/bin/env python3
"""Provision Uptime Kuma monitors and the public status page (idempotent).

Run against your existing Uptime Kuma (KUMA_URL):

    pip install uptime-kuma-api
    KUMA_URL=https://status.example.com KUMA_USER=admin KUMA_PASSWORD=... \
    DOMAIN=example.com METRICS_TOKEN=... [WORDPRESS_URL=...] [POCKET_ID_URL=...] [GLITCHTIP_URL=...] [DEPENDENCIES_URL=...] \
    python3 status/provision-monitors.py

Monitors that need configuration which is not set (WordPress, Pocket-ID) are skipped.
"""
import os
import sys

from uptime_kuma_api import MonitorType, UptimeKumaApi

KUMA_URL = os.environ.get("KUMA_URL", "http://localhost:3001")
DOMAIN = os.environ["DOMAIN"]
TOKEN = os.environ.get("METRICS_TOKEN", "")
WORDPRESS_URL = os.environ.get("WORDPRESS_URL", "").rstrip("/")
POCKET_ID_URL = os.environ.get("POCKET_ID_URL", "").rstrip("/")
GLITCHTIP_URL = os.environ.get("GLITCHTIP_URL", "").rstrip("/")
# Reachable from the Kuma host; the host must be in OBSERVABILITY_ALLOWED_IPS
DEPENDENCIES_URL = os.environ.get("DEPENDENCIES_URL", f"https://{DOMAIN}/api/health/dependencies")


def http(name, url, **extra):
    return {"type": MonitorType.HTTP, "name": name, "url": url, "interval": 60, "maxretries": 2, **extra}


def page(name, path):
    # "</html>" proves the page rendered completely (no blank page or error shell) in any language
    return {
        "type": MonitorType.KEYWORD,
        "name": name,
        "url": f"https://{DOMAIN}{path}",
        "keyword": "</html>",
        "interval": 120,
        "maxretries": 2,
    }


def monitors():
    yield http("Brand Platform (liveness)", f"https://{DOMAIN}/api/health")
    yield http("Brand Platform (readiness + DB)", f"https://{DOMAIN}/api/health/ready")
    yield page("Page: home", "/")
    yield page("Page: login", "/login")
    yield page("Page: brand portal", "/brand")
    if TOKEN:
        # Allowlisted endpoint (blocked by Caddy for other IPs): checks DB, Payload queries, WordPress and Pocket-ID
        yield http(
            "Platform dependencies",
            DEPENDENCIES_URL,
            headers='{"Authorization": "Bearer %s"}' % TOKEN,
        )
    if GLITCHTIP_URL:
        yield http(
            "Error tracking",
            f"{GLITCHTIP_URL}/api/0/",
            accepted_statuscodes=["200-299", "300-399", "400-499"],
        )
    if WORDPRESS_URL:
        yield http("WordPress site", WORDPRESS_URL)
        yield http("WordPress REST API (SSO plugin host)", f"{WORDPRESS_URL}/wp-json/")
    if POCKET_ID_URL:
        yield http("Pocket-ID (OIDC discovery)", f"{POCKET_ID_URL}/.well-known/openid-configuration")
    yield http(
        "Resend API",
        "https://api.resend.com",
        accepted_statuscodes=["200-299", "300-399", "400-499"],
    )


def main():
    api = UptimeKumaApi(KUMA_URL)
    # Kuma 2.x requires `conditions`, which uptime-kuma-api 1.x doesn't send.
    build = api._build_monitor_data
    api._build_monitor_data = lambda **kw: {**build(**kw), "conditions": "[]"}
    api.login(os.environ["KUMA_USER"], os.environ["KUMA_PASSWORD"])
    existing = {m["name"]: m["id"] for m in api.get_monitors()}
    ids = []
    for spec in monitors():
        if spec["name"] in existing:
            ids.append(existing[spec["name"]])
            continue
        result = api.add_monitor(**spec)
        ids.append(result["monitorID"])
        print(f"created: {spec['name']}")

    try:
        slug = "status"
        if not any(p["slug"] == slug for p in api.get_status_pages()):
            api.add_status_page(slug, "Brand Platform Status")
        api.save_status_page(
            slug,
            title="Brand Platform Status",
            publicGroupList=[{"name": "Services", "monitorList": [{"id": i} for i in ids]}],
        )
        print(f"status page: {KUMA_URL}/status/{slug}")
    except Exception as exc:  # status-page API differs on newer Kuma versions
        print(f"status page skipped ({type(exc).__name__}); create it in the Kuma UI")
    api.disconnect()


if __name__ == "__main__":
    sys.exit(main())
