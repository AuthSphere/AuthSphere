# Security Specifications

This document describes the security controls **currently implemented** in AuthSphere.

## Authentication (PKCE S256 & OAuth State)

- Enforces PKCE `S256` (RFC 7636) on `/sdk/authorize` and verifies `code_verifier` on `/sdk/token`.
- OAuth logins generate single-use cryptographic `state` nonces stored hashed in the MongoDB `OAuthState` TTL collection (10-minute expiry).
- Social account linking rejects missing or explicitly unverified emails (`emailVerified === false`).

## Cryptography & Storage

- **Password Storage**: `bcryptjs` (salt rounds: 10), screened against HIBP k-anonymity breached-password checks.
- **JWT Signing**: HS256 using `ACCESS_TOKEN_SECRET` for developer dashboard tokens and a domain-separated `SDK_ACCESS_TOKEN_SECRET` (auto-derived via HMAC from `ACCESS_TOKEN_SECRET` if unset) for SDK end-user access tokens.
- **Stored Tokens & OTPs**: Refresh tokens (`DeveloperSession`, `Session`), developer `refreshToken`, and pending end-user OTPs are stored as SHA-256 hashes.
- **OTP Security**: Generated with `crypto.randomInt(100000, 1000000)` and verified atomically with a 5-attempt cap.
- **Webhook Signing**: Outgoing payloads are signed with HMAC-SHA256 (`X-AuthSphere-Signature`). Delivery validates URLs, blocks private/loopback/metadata IPs, pins resolved IPs against DNS rebinding, and disables redirects.

## Sessions & Cookies

- **Developer Dashboard**: Uses `httpOnly` cookies (`secure` and `sameSite: "none"` in production/Vercel, `"lax"` locally) backed by MongoDB `DeveloperSession` records with `isValid` enforcement and multi-device support.
- **SDK Clients**: `/sdk/token` and `/sdk/refresh` return tokens in JSON and atomically rotate refresh tokens on refresh.

## Rate Limiting

- **Global API (`/api`)**: 100 requests per 15 minutes per IP.
- **Auth & SDK (`/auth`, `/sdk`, developer login/register)**: 20 requests per hour per IP.
- **Developer token refresh (`/api/v1/developers/refresh-token`)**: 60 requests per 15 minutes per IP.
- **Sensitive actions (key rotation, test email, test webhook)**: 10 requests per 15 minutes per IP.

## Audit Logging

Significant security and project events are recorded in the MongoDB `auditlogs` collection (Mongoose model `AuditLog`) with action, category, description, actor, IP address, and user agent.

## Known Planned Improvements

- Asymmetric JWT signing (RS256/EdDSA) + JWKS endpoint
- Enforced per-project brute-force account lockout
- Multi-Factor Authentication (TOTP) and WebAuthn/Passkeys
- Real Redis backing for ephemeral SDK auth requests/codes
