<div align="center">

# Allmende

**Your brand, your server, your commons.**
Self-hosted, open-source brand management: guidelines, assets and on-brand templates in one place, on infrastructure you control.

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](./LICENSE)
![Self-hosted](https://img.shields.io/badge/self--hosted-your_data,_your_server-2ea44f)
![GDPR](https://img.shields.io/badge/GDPR-friendly-003399)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![Payload CMS 3](https://img.shields.io/badge/Payload_CMS-3-black?logo=payloadcms)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-offline_ready-5A0FC8?logo=pwa)

[Why Allmende](#why-allmende) · [Features](#features) · [Quick Start](#quick-start) · [Deployment](#deployment) · [Documentation](#documentation)

<img src="./docs/images/allmende-template-editor.webp" width="900" alt="Anyone can create on-brand: the Allmende template editor with a harvest festival invitation. The selected headline can be changed in the sidebar, using only the brand's colors and fonts.">

</div>

*Allmende* (/ˈalmɛndə/) is the German word for the commons: a resource that belongs to the community and is looked after together. That is the idea behind this project: your brand identity should belong to you and your community, not to a vendor.

Allmende gives your team a single home for its brand identity (logos, colors, typography, guidelines) and a canvas editor that turns brand-locked templates into ready-to-publish marketing materials. Anyone can create on-brand content in minutes, while designers stay in control of what can change.

## Why Allmende

Brand management tools are usually per-seat SaaS products that keep your logos, guidelines and team data in someone else's cloud. Self-hosted, open-source alternatives that combine brand guidelines *and* on-brand template editing are rare.

Allmende is built for the other way around:

- **Own your data.** Runs on your own server, so assets, guidelines and accounts stay with you. GDPR-friendly by design, including a data export for every user.
- **Stay in control.** Designers lock what must not change; everyone else edits only what is allowed.
- **Plug into your infrastructure.** OIDC single sign-on, WordPress SSO and mandatory two-factor authentication.
- **No per-seat pricing.** Open source under AGPL-3.0. Invite your whole team, club or community.

### Who it's for

- **Non-profits, clubs and communities** that need consistent branding across many volunteers without a design team or a SaaS budget.
- **Privacy-conscious and EU organisations** that must keep control over where their data lives.
- **Self-hosters and open-source enthusiasts** who like running their own stack.

### How it compares

| | Allmende | Typical SaaS brand tools |
|---|---|---|
| Where data lives | Your server | Vendor cloud |
| Cost model | Free, self-hosted | Subscription, often per seat |
| Source code | Open (AGPL-3.0) | Closed |
| SSO and 2FA | OIDC, WordPress SSO, TOTP | Often an enterprise add-on |
| Offline access | Installable PWA | Rarely |
| Exit | Export brands as ZIP | Vendor lock-in |

## Screenshots

<img src="./docs/images/allmende-brand-hub.webp" width="900" alt="Your whole brand in one place: the brand hub of a community garden with tiles for its logo, color palettes and further guidelines.">

<img src="./docs/images/allmende-logo-library.webp" width="900" alt="The right logo, every time: the logo library showing the primary, stacked, icon and reversed variants with SVG and PNG downloads.">

<img src="./docs/images/allmende-template-gallery.webp" width="900" alt="Start from a template, not a blank page: the template library with on-brand social media posts, posters and signs.">

*Shown with the German interface and a fictional community garden. Regenerate with [`pnpm screenshots`](./docs/development.md#screenshots-and-video-assets).*

## Features

**Own your data**
- Self-hosted on PostgreSQL with Docker Compose and automatic HTTPS (Caddy)
- Per-user GDPR data export, activity log and configurable log retention
- Brand import/export as ZIP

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
- Email invitations, tamper-evident SSO audit log, rate limits and quotas

**Anywhere**
- Installable PWA with offline access and background sync
- German and English UI, dark mode, ⌘K command palette

## Tech Stack

| Layer | Technology |
|---|---|
| App | [Next.js 16](https://nextjs.org/) (App Router), React 19, TypeScript |
| CMS & data | [Payload CMS 3](https://payloadcms.com/), PostgreSQL 16 |
| Auth | [better-auth](https://www.better-auth.com/) (2FA, OIDC), Payload auth |
| Editor | [Fabric.js 7](http://fabricjs.com/), jsPDF |
| UI | Tailwind CSS 4, Radix UI, Tabler Icons |
| Offline & i18n | Serwist, IndexedDB, next-intl |
| Testing | Vitest, Playwright |
| Ops | Docker Compose, Caddy 2 |

## Quick Start

Requires Node.js 20.19+ / 22.12+, pnpm 9 or 10, and PostgreSQL 16.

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
scp .env deploy/setup.sh root@<server-ip>:/root/          # first install: copy files
ssh root@<server-ip> bash /root/setup.sh                   # prints a deploy key — add it to GitHub (read-only)
ssh deploy@<server-ip>                                     # every update after that:
sudo bash /srv/brand-platform/deploy/setup.sh --update
```

- **Install** hardens the server (deploy user, SSH, firewall, fail2ban), builds and starts the stack, and runs all migrations.
- **Update** backs up the database, pulls the latest code, rebuilds, restarts and migrates.
- **`--php`** applies PHP security updates on the WordPress / YunoHost hosts.

The repository is fetched over SSH with a read-only, per-server deploy key (no PAT). On first run (and on `--update` for servers that still use a PAT) `setup.sh` generates the key, shows the public key, and waits until you add it under *Settings → Deploy keys* (write access unchecked).

> **Warning:** Setup disables root SSH login and only allows the `deploy` user, which receives the keys from `/root/.ssh/authorized_keys`. Make sure your public key is in that file before running it.

See the [deployment guide](./docs/deployment.md) for prerequisites, first admin setup, environment variables and rollback. The install script and helper files are in [`deploy/`](./deploy); the WordPress and YunoHost/Pocket-ID hosts have their own cloud-init files there.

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

Contributions are welcome. Open an [issue](https://github.com/Arbeitr/Brand-Platform/issues) to discuss bigger changes first, then submit a pull request into `dev` with passing `pnpm lint` and `pnpm test:int`. Branch naming and the PR workflow are described in [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

Allmende is free software: you can redistribute it and/or modify it under the terms of the [GNU Affero General Public License v3.0](./LICENSE) as published by the Free Software Foundation. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. If you run a modified version as a network service, you must make its source code available to its users.
