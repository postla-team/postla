<p align="center">
  <a href="https://usepostla.com" target="_blank" rel="noopener noreferrer">
    <img src="apps/frontend/public/logo.svg" alt="Postla Logo" width="72" height="72" />
  </a>
</p>

<h1 align="center">Postla</h1>

<p align="center">
  <strong>Open-source multi-channel social media scheduling, YouTube video publishing, AI/MCP automation, and analytics workspace.</strong>
</p>

<p align="center">
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-AGPL%203.0-14B8A6.svg" alt="License: AGPL-3.0" />
  </a>
</p>

<p align="center">
  <a href="https://usepostla.com">Website</a>
  ·
  <a href="https://usepostla.com/pricing">Pricing</a>
  ·
  <a href="https://usepostla.com/privacy">Privacy Policy</a>
  ·
  <a href="https://usepostla.com/terms">Terms of Service</a>
  ·
  <a href="https://usepostla.com/data-deletion">Data Deletion</a>
</p>

---

## Key Features

- **Multi-Channel Visual Calendar:** Plan, preview, and schedule posts across 28+ social and community platforms from one unified timeline.
- **YouTube Video & Shorts Scheduling:** Upload videos directly from your workspace, configure titles, descriptions, tags, thumbnails, and visibility settings (`Public`, `Unlisted`, `Private`), and monitor YouTube channel & video analytics.
- **OAuth 2.0 MCP Server for AI Assistants:** Connect Claude and other MCP-compatible AI clients via `https://usepostla.com/api/mcp-oauth-dynamic` with RFC 9728 / RFC 8414 OAuth 2.0 dynamic client registration to inspect channels, draft posts, and schedule approved content.
- **Free Beta & Pro Founding Member Tiers:** Start free during beta (up to 3 connected channels, 15 scheduled posts/month, 7-day advance scheduling) with an Early Access waitlist for Pro Founding Members.
- **Public API & Webhooks:** Automate publishing workflows from external tools and scripts.

## Supported Channels

YouTube, Instagram, TikTok, X (Twitter), Facebook Pages, Threads, Pinterest, LinkedIn, Bluesky, Discord, Slack, Mastodon, Reddit, and more.

## Tech Stack

- **Monorepo:** pnpm workspaces (`apps/frontend`, `apps/backend`, `apps/orchestrator`, `apps/commands`, `apps/extension`, `apps/sdk`)
- **Frontend:** Next.js (React, Tailwind CSS, App Router)
- **Backend & Orchestrator:** NestJS, Prisma ORM, PostgreSQL, Redis, Temporal
- **Reverse Proxy:** Caddy + Nginx

## Local Development

### Prerequisites

- Node.js `22.x`, pnpm `10.x`
- Docker (for PostgreSQL, Redis, and Temporal via `docker-compose.dev.yaml`)

### Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Configure .env and start database / cache / Temporal services
docker compose -f docker-compose.dev.yaml up -d

# 3. Sync Prisma schema & generate client
pnpm run prisma-db-push

# 4. Start backend and frontend dev servers (run in separate terminals from repo root)
pnpm --filter postiz-backend run dev
pnpm --filter postiz-frontend run dev
```

## Production Deployment

Production services are defined in [`docker-compose.prod.yaml`](docker-compose.prod.yaml), [`Dockerfile.prod`](Dockerfile.prod), and [`Caddyfile`](Caddyfile), and can be deployed via [`deploy.ps1`](deploy.ps1).

## Privacy, Security & Platform Compliance

- **Official OAuth 2.0 Flows:** Channels connect through each platform's official OAuth 2.0 consent flow; Postla never collects or stores user social passwords.
- **Encryption at Rest & In Transit:** OAuth access and refresh tokens are encrypted at rest with AES-256 and transmitted over HTTPS/TLS.
- **Google & YouTube Limited Use:** Postla's use and transfer of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including Limited Use requirements.

## License & Attribution

This repository is licensed under the **GNU Affero General Public License v3.0 (GNU AGPL-3.0)** — see [`LICENSE`](LICENSE).

Based on [Postiz](https://github.com/gitroomhq/postiz-app), © 2025 Nevo David.
