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
import { buildAllowedOrigins } from "./utils/security.js";
import routes from "./routes/index.js"; // centralized routes
import homeHandler from "./home.js";

const app = express();

app.set("trust proxy", 1);

// --- Performance & Traceability ---
app.use(compression());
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

// Use Morgan with Winston stream
const morganFormat = process.env.NODE_ENV === "production" ? "combined" : "dev";
app.use(morgan(morganFormat, { stream }));

// --- CORS Configuration ---
// SDK routes (/sdk/*) intentionally bypass the server-level allowlist.
// Each project defines its own allowedOrigins in the DB, which is enforced
// by the sdkCors middleware mounted on the /sdk router itself.
// All other routes use the server allowlist below.

// SDK_CORS_BYPASS_RE matches /sdk and any sub-path e.g. /sdk/token
const SDK_PATH_RE = /^\/sdk(\/|$)/;

app.use((req, res, next) => {
  const origin = req.headers.origin;

  // ── SDK routes: let sdkCors enforce per-project allowedOrigins, while still
  // setting safe baseline CORS headers so errors raised before sdkCors
  // (e.g. authLimiter 429 or JSON parse 400) remain readable by browsers. ──
  if (SDK_PATH_RE.test(req.path)) {
    if (origin) {
      const allowedOrigins = buildAllowedOrigins();
      const isLocalDevOrigin =
        process.env.NODE_ENV !== "production" &&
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
    process.env.NODE_ENV !== "production" &&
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
app.use(express.static("public"));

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
  res.status(200).json({
    status: "OK",
    uptime: `${process.uptime().toFixed(2)}s`,
  });
});

// --- Mount all API routes ---
app.use(routes);

// --- Global Error Handler ---
app.use(handleError);

export default app;
