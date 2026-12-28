# API Reference

Overview of the AuthSphere REST API and WebSocket telemetry events.

> Interactive OpenAPI docs are available locally at `/api-docs` (disabled in production unless `ENABLE_SWAGGER=true`).

## SDK Endpoints (`/sdk`)

- `GET /sdk/authorize`: Initiates OAuth 2.0 / local auth with enforced PKCE `S256`. Pass `json=true` to receive `{ requestId }` as JSON.
- `POST /sdk/token`: Exchanges an authorization `code` and `code_verifier` for access/refresh tokens and user profile.
- `POST /sdk/refresh`: Atomically rotates a refresh token and issues a new token pair.
- `POST /sdk/register`: Registers a local end-user (HIBP password screening + OTP email).
- `POST /sdk/login-local`: Authenticates a local end-user with email/password for an `sdk_request`.
- `POST /sdk/verify-otp`: Verifies a 6-digit OTP code (atomic 5-attempt limit).
- `POST /sdk/resend-verification`: Issues and emails a new verification OTP.

## OAuth Endpoints (`/auth`)

- `GET /auth/:provider` & `GET /auth/:provider/callback`
- Supported providers: `google`, `github`, `discord`, `linkedin`, `gitlab`, `twitch`, `bitbucket`, `microsoft`.
- `GET /auth/session/:token`: Exchanges a short-lived Google OAuth bridge token.

## Developer Endpoints (`/api/v1/developers`)

- `POST /register`, `POST /login`, `POST /refresh-token`, `POST /logout`
- `GET /me`, `GET /stats`, `PUT /profile`, `GET /settings`, `PUT /preferences`, `PUT /organization`, `DELETE /account`

## Project Endpoints (`/api/v1/projects`)

- `GET /`, `POST /`, `GET /:projectId`, `PATCH /:projectId`, `DELETE /:projectId`
- `POST /:projectId/rotate-keys`
- `GET /:projectId/providers-config`
- `GET /:projectId/users`, `DELETE /:projectId/users/:userId`
- `PATCH /:projectId/users/:userId/verify`, `PATCH /:projectId/users/:userId/block`
- `POST /:projectId/send-test-email`
- `POST /:projectId/webhooks`, `DELETE /:projectId/webhooks/:webhookId`, `POST /:projectId/webhooks/:webhookId/test`

## Sessions, Audit Logs, Analytics & Notifications

- `/api/v1/sessions`: `GET /`, `DELETE /:sessionId`, `POST /revoke-others`, `POST /revoke-all`
- `/api/v1/audit-logs`: project/developer audit log queries
- `/api/v1/analytics`: `overview`, `charts`, `recent` endpoints
- `/api/v1/notifications`: developer notification center

## WebSocket Telemetry (`/ws`)

AuthSphere exposes an authenticated native WebSocket endpoint at `/ws` (backed by Cloudflare Durable Objects on Workers and an RFC 6455 upgrade handler on Node.js).

- **Authentication**: Clients must pass a valid developer `accessToken` (cookie, `Authorization: Bearer ...`, or `?token=...`) and a `projectId` query parameter belonging to that developer.
- **Events emitted**: `AUTH_REQUEST`, `AUTH_CODE_ISSUED`, `TOKEN_EXCHANGED`, `TOKEN_REFRESHED`.
