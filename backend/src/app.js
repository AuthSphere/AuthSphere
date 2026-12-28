import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import compression from "compression";
import crypto from "crypto";
import hpp from "hpp";
import morgan from "morgan";
import mongoSanitize from "express-mongo-sanitize";

import logger, { stream } from "./utils/logger.js";
import { handleError } from "./utils/AppError.js";
import { globalLimiter } from "./middlewares/rateLimiter.js";
import { swaggerDocs } from "./configs/swagger.js";
import { conf, validateEnv } from "./configs/env.js";
import { buildAllowedOrigins } from "./utils/security.js";
import { acquireDB } from "./database/connectDB.js";
import {
  consumeWorkerRequestContext,
  getWorkerCtx,
  isCloudflareWorkerRuntime,
  runWithWorkerContext,
} from "./utils/workerContext.js";
import routes from "./routes/index.js"; // centralized routes
import homeHandler from "./home.js";

const app = express();

app.set("trust proxy", 1);

const isCloudflareWorker = isCloudflareWorkerRuntime();

// Bind per-request Cloudflare Workers { env, ctx } into AsyncLocalStorage inside Express
if (isCloudflareWorker) {
  app.use((req, _res, next) => {
    const workerReqCtx = consumeWorkerRequestContext(req);
    if (workerReqCtx) {
      return runWithWorkerContext(workerReqCtx.env, workerReqCtx.ctx, next);
    }
    return next();
  });
}

// ── Ensure MongoDB is connected in THIS execution context ─────────────────────
// Skip DB connection for health/root/non-SDK preflight requests so /health is instant.
// SDK preflight OPTIONS still needs DB for dynamic per-project allowedOrigins lookup.
const SKIP_DB_PATHS = new Set(["/", "/health", "/favicon.ico"]);
const SDK_PATH_RE = /^\/sdk(\/|$)/;

app.use(async (req, res, next) => {
  const isNonSdkPreflight =
    req.method === "OPTIONS" && !SDK_PATH_RE.test(req.path);
  if (isNonSdkPreflight || SKIP_DB_PATHS.has(req.path)) {
    return next();
  }

  try {
    if (isCloudflareWorker) {
      validateEnv();
    }
    const release = await acquireDB();
    let released = false;
    const releaseOnce = () => {
      if (released) return;
      released = true;
      const p = release().catch((err) => {
        logger.warn("DB release failed:", { error: err.message });
      });
      const workerCtx = getWorkerCtx();
      if (workerCtx && typeof workerCtx.waitUntil === "function") {
        workerCtx.waitUntil(p);
      }
    };
    res.once("finish", releaseOnce);
    res.once("close", releaseOnce);
    next();
  } catch (err) {
    logger.error("Request initialization failed:", { error: err.message });
    const status = /Missing required environment variables/i.test(err.message)
      ? 500
      : 503;
    res.status(status).json({
      success: false,
      message:
        status === 500
          ? "Server configuration incomplete"
          : "Database unavailable",
    });
  }
});
// ─────────────────────────────────────────────────────────────────────────────

// --- Performance & Traceability ---
if (!isCloudflareWorker) {
  app.use(compression());
}
app.use((req, res, next) => {
  try {
    req.id = crypto.randomUUID?.() || Date.now().toString();
    next();
  } catch (_err) {
    next();
  }
});

// Attach logger to request object (as early as possible)
app.use((req, res, next) => {
  try {
    req.logger =
      typeof logger?.child === "function"
        ? logger.child({ requestId: req.id })
        : logger;
    next();
  } catch (_err) {
    req.logger = logger;
    next();
  }
});

// Use Morgan with Winston stream in Node.js only (Morgan uses `new Function()`)
if (!isCloudflareWorker) {
  const morganFormat = conf.isProduction ? "combined" : "dev";
  app.use(morgan(morganFormat, { stream }));
} else {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      const duration = Date.now() - start;
      logger.info(
        `HTTP ${req.method} ${req.url} ${res.statusCode} - ${duration}ms`,
      );
    });
    next();
  });
}

// --- CORS Configuration ---
// SDK routes (/sdk/*) intentionally bypass the server-level allowlist.
// Each project defines its own allowedOrigins in the DB, which is enforced
// by the sdkCors middleware mounted on the /sdk router itself.
// All other routes use the server allowlist below.

app.use((req, res, next) => {
  const origin = req.headers.origin;

  // ── SDK routes: let sdkCors enforce per-project allowedOrigins, while still
  // setting safe baseline CORS headers so errors raised before sdkCors
  // (e.g. authLimiter 429 or JSON parse 400) remain readable by browsers. ──
  if (SDK_PATH_RE.test(req.path)) {
    if (origin) {
      const allowedOrigins = buildAllowedOrigins();
      const isLocalDevOrigin =
        !conf.isProduction &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
      if (allowedOrigins.includes(origin) || isLocalDevOrigin) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Vary", "Origin");
      } else {
        res.setHeader("Access-Control-Allow-Origin", "*");
      }
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET,POST,PUT,DELETE,PATCH,OPTIONS",
      );
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, X-Requested-With, X-Public-Key",
      );
    }
    return next();
  }

  // ── All other routes: enforce the server allowlist ──
  if (!origin) return next(); // server-to-server / curl

  const allowedOrigins = buildAllowedOrigins();
  const isLocalDevOrigin =
    !conf.isProduction &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

  if (allowedOrigins.includes(origin) || isLocalDevOrigin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
    if (req.method === "OPTIONS") {
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET,POST,PUT,DELETE,PATCH,OPTIONS",
      );
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, X-Requested-With",
      );
      return res.sendStatus(204);
    }
    return next();
  }

  logger.warn(
    `CORS blocked origin: "${origin}". Allowed: [${allowedOrigins.join(", ")}]`,
  );
  return res.status(403).json({ success: false, error: "Not allowed by CORS" });
});

// --- Standard Middleware (Parser) ---
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(cookieParser());
if (!isCloudflareWorker) {
  app.use(express.static("public"));
}

// --- Security Middleware ---
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://cdn.tailwindcss.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        imgSrc: ["'self'", "data:", "https:"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        connectSrc: ["'self'", "https:"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
  }),
);
// Express 5 compatibility: req.query is a getter-only property on the prototype.
// Redefining it on the request instance makes it writable so express-mongo-sanitize can modify it.
app.use((req, res, next) => {
  if (req.query) {
    Object.defineProperty(req, "query", {
      value: { ...req.query },
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }
  next();
});
app.use(mongoSanitize());
app.use(hpp());

// --- Global Rate Limiting ---
app.use("/api", globalLimiter);

// --- Swagger Documentation ---
swaggerDocs(app);

// --- Home & Health Check ---
app.get("/", homeHandler);
app.get("/health", (req, res) => {
  const uptime = typeof process.uptime === "function" ? process.uptime() : 0;
  res.status(200).json({
    status: "OK",
    uptime: `${uptime.toFixed(2)}s`,
  });
});

// --- Mount all API routes ---
app.use(routes);

// --- Global Error Handler ---
app.use(handleError);

export default app;
