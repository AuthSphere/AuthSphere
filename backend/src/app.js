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
import {
  buildAllowedOrigins,
  resolveCorsHeaders,
  SDK_PATH_RE,
} from "./utils/security.js";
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

// ── CORS Configuration (runs BEFORE DB acquisition so 503/500 errors keep CORS) ──
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!origin) return next();

  const corsHeaders = resolveCorsHeaders(origin, req.path);
  if (corsHeaders === null) {
    logger.warn(
      `CORS blocked origin: "${origin}". Allowed: [${buildAllowedOrigins().join(", ")}]`,
    );
    return res
      .status(403)
      .json({ success: false, error: "Not allowed by CORS" });
  }

  for (const [header, value] of Object.entries(corsHeaders)) {
    res.setHeader(header, value);
  }

  if (req.method === "OPTIONS" && !SDK_PATH_RE.test(req.path)) {
    return res.sendStatus(204);
  }

  return next();
});

// ── Ensure MongoDB is connected in THIS execution context ─────────────────────
// Skip DB connection for health/root/non-SDK preflight requests so /health is instant.
// SDK preflight OPTIONS still needs DB for dynamic per-project allowedOrigins lookup.
const SKIP_DB_PATHS = new Set(["/", "/health", "/favicon.ico"]);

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
