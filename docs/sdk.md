# SDK Integration Guide

Overview of integrating `@authsphere/sdk` (maintained in [`AuthSphere/SDK`](https://github.com/AuthSphere/SDK)).

## Installation

```bash
npm install @authsphere/sdk
```

## Initialization

```javascript
import AuthSphere from "@authsphere/sdk";

AuthSphere.initAuth({
  publicKey: "YOUR_PROJECT_PUB_KEY",
  projectId: "YOUR_PROJECT_ID",
  redirectUri: window.location.origin + "/callback",
  baseUrl: "http://localhost:8000",
});
```

## Token Storage

In the current SDK (`@authsphere/sdk`):

- `accessToken`, `refreshToken`, and `expiresAt` are stored in **`sessionStorage`**.
- `user`, `code_verifier`, and `state` are stored in **`localStorage`**.
- `fetchWithAuth()` checks expiration, refreshes via `POST /sdk/refresh` (which atomically rotates the refresh token server-side), and retries once on `401`.

## Error Handling

The SDK throws `AuthError` (with uppercase error codes such as `AUTH_ERROR`, `NETWORK_ERROR`, `TOKEN_EXPIRED`, `PKCE_ERROR`, `STATE_VALIDATION_ERROR`):

```javascript
import AuthSphere, { AuthError } from "@authsphere/sdk";

try {
  await AuthSphere.handleAuthCallback();
} catch (error) {
  if (error instanceof AuthError) {
    console.error(error.code, error.message);
  }
}
```

## Local Email/Password Login

```javascript
await AuthSphere.loginLocal({
  email,
  password,
  sdk_request,
});
```

For full React and API documentation, see the [`AuthSphere/SDK` docs](https://github.com/AuthSphere/SDK/tree/main/docs).
