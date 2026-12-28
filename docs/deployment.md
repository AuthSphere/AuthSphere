# Deployment Guide

Guidelines for deploying AuthSphere to production environments.

## Environment Variables

Configure these environment variables for the backend (`backend/.env` or platform secrets):

```env
PORT=8000
BASE_URL=https://your-api.example.com
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/authsphere
CORS_ORIGIN=https://your-dashboard.example.com
FRONTEND_URL=https://your-dashboard.example.com
CLI_URL=http://localhost:5001

ACCESS_TOKEN_SECRET=replace-with-64-byte-hex-secret
ACCESS_TOKEN_EXPIRY=1d
REFRESH_TOKEN_SECRET=replace-with-64-byte-hex-secret
REFRESH_TOKEN_EXPIRY=10d
# Optional: distinct secret for SDK end-user access tokens
# (auto-derived via HMAC from ACCESS_TOKEN_SECRET if unset)
SDK_ACCESS_TOKEN_SECRET=
ENABLE_SWAGGER=false

# Email delivery (Cloudflare Email binding or Resend HTTP recommended for Workers; SMTP for Node.js)
EMAIL_FROM=
RESEND_API_KEY=
```

See [`.env.example`](../.env.example) for OAuth provider and SMTP variables.

For the frontend (`frontend/.env` or Docker build args):

```env
VITE_API_URL=https://your-api.example.com/api/v1
VITE_BACKEND_URL=https://your-api.example.com
```

## Database Setup (MongoDB)

AuthSphere requires MongoDB (v6/v7+ recommended):

- Enable authentication and TLS.
- MongoDB Atlas is recommended for managed backups and scaling.
- Before deploying the hashed-token changes over an existing database with active sessions/OTPs, run:
  ```bash
  node backend/scripts/migrate-hash-tokens.js --dry-run
  node backend/scripts/migrate-hash-tokens.js
  ```

## Docker Compose

The included `docker-compose.yml` runs MongoDB, the backend, and the Nginx-served frontend (which proxies `/api/`, `/auth/`, `/sdk/`, and `/ws` to the backend):

```bash
docker-compose up --build
```

- Dashboard: `http://localhost:3000`
- Backend API: `http://localhost:8000`

## Reverse Proxy (Nginx)

When running behind Nginx/Traefik with TLS termination, forward `/api/`, `/auth/`, `/sdk/`, and WebSocket upgrades on `/ws` to the backend service on port `8000`.

## Cloudflare Workers & Pages Production Setup

- **Backend Worker** (`backend/wrangler.jsonc`): Deployed at `https://authsphere-backend.madhavsemwal9.workers.dev` via `nodejs_compat`, `cloudflare:node` (`httpServerHandler`), Durable Objects (`WEBSOCKET_DO` for `/ws`), and Workers Rate Limiting bindings (`GLOBAL_LIMITER`, `AUTH_LIMITER`, `REFRESH_LIMITER`, `STRICT_ACTION_LIMITER`).
- **Frontend Dashboard** (Cloudflare Pages `authsphere`): Deployed at `https://authsphere.pages.dev` (root directory `frontend`, build command `npm run build`, output directory `dist`) with `VITE_API_URL=https://authsphere-backend.madhavsemwal9.workers.dev/api/v1` and `VITE_BACKEND_URL=https://authsphere-backend.madhavsemwal9.workers.dev`.

1. Configure secrets via `npx wrangler secret put <KEY>` inside `backend/` (`MONGODB_URI`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `CORS_ORIGIN`, `FRONTEND_URL`, `BASE_URL`, OAuth keys, and `RESEND_API_KEY` + `EMAIL_FROM` for transactional OTP email).
2. Run a dry-run bundle check with `npm run build` inside `backend/`, and deploy with `npm run deploy`.
3. Note: Because Mongoose shares a global connection singleton, plain Worker isolates serialize DB-backed requests through `acquireDB()` per request context. For lower latency at high concurrency, consider migrating queries to a MongoDB Durable Object.
