# AuthSphere Backend

Node.js API engine managing identity orchestration, project API keys, and multi-tenant isolation.

[![Node.js](https://img.shields.io/badge/Backend-Node.js-339933?style=for-the-badge&logo=node.js)](https://nodejs.org/)

<p>
  <a href="https://authsphere-backend.madhavsemwal9.workers.dev">Live API Worker</a> •
  <a href="#setup">Setup</a> •
  <a href="#api-endpoints">API Endpoints</a>
</p>

---

## Overview

The backend serves as the core API for the AuthSphere ecosystem. It handles OAuth 2.0 / OIDC handshakes, manages per-project keys and settings, and orchestrates developer and end-user authentication workflows.

## Architecture & Security

- **Identity Signing**: Developer and SDK end-user access tokens (JWTs) are signed with HS256 using domain-separated secrets (`ACCESS_TOKEN_SECRET` and `SDK_ACCESS_TOKEN_SECRET`, auto-derived via HMAC when unset).
- **OAuth 2.0 & PKCE**: Implements Authorization Code Flow with enforced PKCE S256 (RFC 7636) and MongoDB TTL-backed single-use CSRF `state` nonces.
- **Password Hashing**: Local credentials are hashed with `bcryptjs` (salt rounds: 10) and screened against HIBP k-anonymity breach checks.
- **Stored Tokens & OTPs**: Refresh tokens, pending OTPs, and OAuth state nonces are stored as SHA-256 hashes; OTPs are generated via `crypto.randomInt` with atomic 5-attempt lockout.
- **Webhooks**: Outgoing HMAC-SHA256 signed webhooks with DNS/IP SSRF blocking and pinned socket lookups.

## Features

- **Project Isolation**: Keys, allowed origins, redirect URIs, and users are isolated per project.
- **Provider Adapters**: Google, GitHub, Discord, LinkedIn, GitLab, Twitch, Bitbucket, and Microsoft.
- **Audit Logging**: Structured audit logs capturing action, category, actor, IP, and User-Agent.
- **Email Branding**: Dynamically injects escaped/sanitized project branding into OTP verification emails.
- **Verification Lifecycle**: 6-digit OTP generation, hashed storage, and atomic verification.

## API Endpoints

### Developers (`/api/v1/developers`)

- `POST /api/v1/developers/register` / `POST /api/v1/developers/login`
- `POST /api/v1/developers/refresh-token` / `POST /api/v1/developers/logout`
- `GET /api/v1/developers/me` / `GET /api/v1/developers/stats`
- `PUT /api/v1/developers/profile` / `GET /api/v1/developers/settings` / `PUT /api/v1/developers/preferences` / `PUT /api/v1/developers/organization`
- `DELETE /api/v1/developers/account`

### Projects & Users (`/api/v1/projects`)

- `GET /api/v1/projects` / `POST /api/v1/projects`
- `GET /api/v1/projects/:projectId` / `PATCH /api/v1/projects/:projectId` / `DELETE /api/v1/projects/:projectId`
- `POST /api/v1/projects/:projectId/rotate-keys`
- `GET /api/v1/projects/:projectId/providers-config`
- `GET /api/v1/projects/:projectId/users`
- `DELETE /api/v1/projects/:projectId/users/:userId`
- `PATCH /api/v1/projects/:projectId/users/:userId/verify`
- `PATCH /api/v1/projects/:projectId/users/:userId/block`
- `POST /api/v1/projects/:projectId/send-test-email`
- `POST /api/v1/projects/:projectId/webhooks`
- `DELETE /api/v1/projects/:projectId/webhooks/:webhookId`
- `POST /api/v1/projects/:projectId/webhooks/:webhookId/test`

### SDK & OAuth (`/sdk` and `/auth`)

- `GET /sdk/authorize`: Initiate PKCE S256 authorization flow.
- `POST /sdk/token`: Exchange authorization code + `code_verifier` for tokens.
- `POST /sdk/refresh`: Rotate refresh token and issue new access token.
- `POST /sdk/register`: Register local end-user.
- `POST /sdk/login-local`: Authenticate local end-user.
- `POST /sdk/verify-otp`: Verify 6-digit OTP challenge.
- `POST /sdk/resend-verification`: Resend OTP challenge.
- `GET /auth/:provider`: Start OAuth handshake (`google`, `github`, `discord`, `linkedin`, `gitlab`, `twitch`, `bitbucket`, `microsoft`).

### Telemetry, Sessions & Notifications

- `GET /api/v1/audit-logs/project/:projectId`: Retrieve project audit logs.
- `GET /api/v1/analytics/overview/:projectId`: Project analytics overview.
- `GET /api/v1/sessions`: Manage active developer sessions.
- `GET /api/v1/notifications`: Retrieve developer notifications.

## Setup

**Prerequisites**:

- Node.js v20+
- MongoDB instance (local or Atlas)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Generate ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET using `openssl rand -hex 64`.

# 3. Start the server
npm run dev
```

The API runs on `http://localhost:8000` by default.

## Tech Stack

| Component     | Technology                          |
| ------------- | ----------------------------------- |
| **Runtime**   | Node.js (v20+) / Cloudflare Workers |
| **Framework** | Express.js 5                        |
| **Database**  | MongoDB, Mongoose ODM               |
| **Security**  | Node `crypto`, `bcryptjs`, JWT      |
| **Email**     | Cloudflare Email / Resend / SMTP    |
