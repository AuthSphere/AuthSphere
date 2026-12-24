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

The included `docker-compose.yml` runs MongoDB, the backend, and the Nginx-served frontend (which proxies `/api/` and `/socket.io/` to the backend):

```bash
docker-compose up --build
```

- Dashboard: `http://localhost:3000`
- Backend API: `http://localhost:8000`

## Reverse Proxy (Nginx)

When running behind Nginx/Traefik with TLS termination, forward `/api/`, `/auth/`, `/sdk/`, and WebSocket upgrades on `/socket.io/` to the backend service on port `8000`. Note that Socket.IO requires a persistent Node server rather than a serverless function runtime.
