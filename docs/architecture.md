# Architecture & Design

This document details the internal architecture and design patterns used in AuthSphere.

## Repository Structure

AuthSphere is organized into separate repositories:

- `backend` (in `AuthSphere`): The Core API Engine (Node.js/Express 5).
- `frontend` (in `AuthSphere`): The Command Center (React 19 + Vite).
- [`SDK`](https://github.com/AuthSphere/SDK): The TypeScript client SDK (`@authsphere/sdk`).
- [`Test`](https://github.com/AuthSphere/Test): A reference integration app.

## System Architecture

```mermaid
graph TD
    A[Client Application] -->|Auth Request / PKCE| B(Universal SDK - AuthSphere/SDK)
    B -->|OAuth / API Calls| C(API Engine /backend)
    C -->|Database Operations| D[(MongoDB)]
    E(Admin Dashboard /frontend) -->|Admin API / WebSockets| C
```

### 1. API Engine (`/backend`)

Built with Node.js and Express 5:

- **Authentication Lifecycle**: Manages OAuth 2.0 handshakes, OTP verification, and JWT signing (HS256 with domain-separated secrets for developer vs. SDK end-user access tokens).
- **Multi-Tenant Isolation**: Per-project keys, redirect URIs, allowed origins, webhooks, and isolated end-user collections.
- **Live Telemetry**: Authenticated WebSockets (`/ws`, powered by Cloudflare Durable Objects on Workers or Node.js HTTP upgrades) stream per-project authentication events to the dashboard.
- **Database Interaction**: MongoDB via Mongoose stores developers, projects, end-users, hashed sessions, OAuth state nonces (TTL collection), audit logs, and notifications. Passwords are hashed with `bcryptjs`.

### 2. Admin Dashboard (`/frontend`)

A React 19 application using Vite, Tailwind CSS v4, TanStack Query, and Zustand:

- Manage project keys, redirect URIs, allowed origins, and webhooks.
- Manage end-users (verification toggle, blocking, deletion).
- Customize verification email templates with sanitized live previews.
- Monitor live authentication events, analytics, audit logs, and active developer sessions.
- Configure OAuth providers (`google`, `github`, `discord`, `linkedin`, `gitlab`, `twitch`, `bitbucket`, `microsoft`).

### 3. Universal SDK ([`AuthSphere/SDK`](https://github.com/AuthSphere/SDK))

A zero-runtime-dependency TypeScript SDK that wraps PKCE S256 generation, state validation, callback exchange, token refresh, and React context bindings.

### 4. Reference Implementation ([`AuthSphere/Test`](https://github.com/AuthSphere/Test))

A sample Vite + React application demonstrating integration with `@authsphere/sdk`.

## Authentication Workflow (PKCE Flow)

```mermaid
sequenceDiagram
    participant User
    participant App as Client Application (SDK)
    participant AuthSphere as API Engine (Backend)

    User->>App: Clicks "Login"
    App->>App: Generates PKCE Code Verifier & S256 Challenge
    App->>AuthSphere: GET /sdk/authorize (with Challenge & State)
    AuthSphere->>User: Presents Login UI (OAuth / Local Email)
    User->>AuthSphere: Authenticates
    AuthSphere->>App: Redirects back with Authorization Code & State
    App->>AuthSphere: POST /sdk/token (Code + Code Verifier)
    AuthSphere->>AuthSphere: Validates Verifier matches Challenge
    AuthSphere->>App: Returns Access Token, Refresh Token & User
```
