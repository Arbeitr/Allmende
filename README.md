<div align="center">

# Brand Platform

**Self-hosted brand management. Keep every asset, guideline and marketing material on brand.**

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](./LICENSE)
![Next.js 15](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![Payload CMS 3](https://img.shields.io/badge/Payload_CMS-3-black?logo=payloadcms)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-offline_ready-5A0FC8?logo=pwa)

[Features](#features) · [Quick Start](#quick-start) · [Deployment](#deployment) · [Documentation](#documentation)

</div>

Brand Platform gives your team a single home for its brand identity (logos, colors, typography, guidelines) and a canvas editor that turns brand-locked templates into ready-to-publish marketing materials. Anyone can create on-brand content in minutes, while designers stay in control of what can change.

## Features

**Brand hub**
- Brand portals with logo sets, color palettes (incl. WCAG info), typography, iconography, imagery and layout systems
- Rich-text guidelines, moodboards and downloadable asset collections
- Public, unlisted or private brands with per-brand team membership

**Template editor**
- Canvas editor with smart guides, snapping and undo/redo
- Per-element permissions, locked elements and brand-constrained colors, fonts and text lengths
- Presets for social media, print and web banners; PDF export

**Teams & security**
- Roles: Super-Admin, Sub-Admin, Creator, Viewer
- Email/password with 2FA, OIDC SSO (e.g. Pocket-ID) with mandatory TOTP, WordPress SSO
- Email invitations, activity log, tamper-evident SSO audit log, rate limits and quotas

**Anywhere**
- Installable PWA with offline access and background sync
- German and English UI, dark mode, ⌘K command palette

## Tech Stack

| Layer | Technology |
|---|---|
| App | [Next.js 15](https://nextjs.org/) (App Router), React 19, TypeScript |
| CMS & data | [Payload CMS 3](https://payloadcms.com/), PostgreSQL 16 |
| Auth | [better-auth](https://www.better-auth.com/) (2FA, OIDC), Payload auth |
| Editor | [Fabric.js 6](http://fabricjs.com/), jsPDF |
| UI | Tailwind CSS 4, Radix UI, Tabler Icons |
| Offline & i18n | Serwist, IndexedDB, next-intl |
| Testing | Vitest, Playwright |
| Ops | Docker Compose, Caddy 2 |

## Quick Start

Requires Node.js 18.20.2+ / 20.9.0+, pnpm 9 or 10, and PostgreSQL 16.

```bash
git clone https://github.com/Arbeitr/Brand-Platform.git
cd Brand-Platform
pnpm install
cp .env.example .env            # set DATABASE_URI, PAYLOAD_SECRET, BETTER_AUTH_SECRET, BETTER_AUTH_URL
pnpm payload migrate            # Payload schema
pnpm exec better-auth migrate   # auth tables
pnpm seed                       # optional sample data
pnpm dev
```

Open http://localhost:3000 (app) or http://localhost:3000/admin (CMS). The seed creates a dev admin `admin@example.com` with a random password printed once (set `SEED_ADMIN_PASSWORD` to choose it, or to reset an existing admin).

> **Tips:** Use `localhost` instead of `postgres` as the host in `DATABASE_URI`. To run Postgres in Docker, uncomment the port mapping of the `postgres` service in `docker-compose.yml` and run `docker compose up -d postgres`. Generate secrets with `openssl rand -base64 32`.

## Deployment

Production runs on a single VPS with Docker Compose: Next.js, PostgreSQL, a one-shot migrator and Caddy (automatic HTTPS).

```bash
cp .env.example .env                                       # fill in all values
bash deploy/deploy-remote.sh root@<server-ip>              # first install
bash deploy/deploy-remote.sh deploy@<server-ip> --update   # every update after that
```

- **Install** hardens the server (deploy user, SSH, firewall, fail2ban), builds and starts the stack, and runs all migrations.
- **Update** backs up the database, pulls the latest code, rebuilds, restarts and migrates.
- **`--php`** applies PHP security updates on the WordPress / YunoHost hosts.

**Directly on the server** (as root, without `deploy-remote.sh`):

```bash
apt-get update && apt-get install -y git
git clone https://x-access-token:<GITHUB_PAT>@github.com/Arbeitr/Brand-Platform.git /tmp/bp
cp /tmp/bp/deploy/setup.sh /tmp/bp/.env.example /root/ && rm -rf /tmp/bp
cd /root && mv .env.example .env && nano .env              # fill in all values
bash setup.sh                                              # first install
sudo bash /srv/brand-platform/deploy/setup.sh --update     # every update after that
```

> **Warning:** Setup disables root SSH login and only allows the `deploy` user, which receives the keys from `/root/.ssh/authorized_keys`. Make sure your public key is in that file before running it.

See the [deployment guide](./docs/deployment.md) for prerequisites, first admin setup, environment variables and rollback. Cloud-init files for the app, WordPress and YunoHost/Pocket-ID servers are in [`deploy/`](./deploy).

## Development

| Command | Description |
|---|---|
| `pnpm dev` | Start the dev server |
| `pnpm build` / `pnpm start` | Production build / server |
| `pnpm lint` | Lint the codebase |
| `pnpm test:int` / `pnpm test:e2e` | Vitest / Playwright tests (E2E needs a running server) |
| `pnpm migrate:check` | Create a migration if the schema changed |
| `pnpm generate:types` | Regenerate Payload types |

After schema changes, run `pnpm migrate:check`, commit `src/migrations/` and regenerate types. More in the [development guide](./docs/development.md).

## Documentation

Full documentation lives in [`docs/`](./docs):

- **Overview:** [Architecture](./docs/architecture.md) · [Collections](./docs/collections.md) · [API reference](./docs/api-reference.md) · [Quick reference](./docs/quick-reference.md)
- **Features:** [Template system](./docs/template-system.md) · [Offline mode](./docs/offline-mode.md) · [UI components](./docs/ui-components.md) · [Admin UI](./docs/admin-ui.md)
- **Auth & SSO:** [Authentication](./docs/authentication.md) · [WordPress SSO](./docs/wordpress-sso.md) · [WordPress plugins](./docs/wordpress-plugins.md)
- **Operations:** [Development](./docs/development.md) · [Deployment](./docs/deployment.md) · [Environment variables](./docs/environment-variables.md)

## How It's Built

I lead design, UX research and software engineering on this project: requirements, user flows, interface design, architecture, data model and access control. The code itself is written by AI, primarily Claude Code, with GitHub Copilot alongside.

I don't write the code by hand, but I decide what gets built, how it fits together and when it is good enough. Each change starts with a clear specification and is reviewed, tested and revised until it meets that bar. Project conventions in [`AGENTS.md`](./AGENTS.md) and [`docs/`](./docs) give the assistants the context they need to write code that fits the existing codebase.

Contributions made with AI assistance are welcome under the same standards.

## Contributing

Contributions are welcome. Open an [issue](https://github.com/Arbeitr/Brand-Platform/issues) to discuss bigger changes first, then submit a pull request with passing `pnpm lint` and `pnpm test:int`.

## License

Brand Platform is free software: you can redistribute it and/or modify it under the terms of the [GNU Affero General Public License v3.0](./LICENSE) as published by the Free Software Foundation. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. If you run a modified version as a network service, you must make its source code available to its users.
