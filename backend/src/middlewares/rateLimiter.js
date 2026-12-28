import rateLimit from "express-rate-limit";
import { AppError } from "../utils/AppError.js";
import {
  getWorkerEnv,
  isCloudflareWorkerRuntime,
} from "../utils/workerContext.js";

const isCloudflareWorker = isCloudflareWorkerRuntime();

const FALLBACK_MAX_KEYS = 5000;
const fallbackBuckets = new Map();

function checkFallbackBucket(key, max, windowMs) {
  const now = Date.now();
  if (fallbackBuckets.size >= FALLBACK_MAX_KEYS) {
    for (const [k, entry] of fallbackBuckets) {
      if (now >= entry.resetAt) fallbackBuckets.delete(k);
    }
    if (fallbackBuckets.size >= FALLBACK_MAX_KEYS) {
      const oldestKey = fallbackBuckets.keys().next().value;
      if (oldestKey) fallbackBuckets.delete(oldestKey);
    }
  }

  const current = fallbackBuckets.get(key);
  if (!current || now >= current.resetAt) {
    fallbackBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, retryAfterSec: Math.ceil(windowMs / 1000) };
  }

  if (current.count >= max) {
    return {
      success: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    success: true,
    retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

function resolveRateLimitKey(req, prefix) {
  const devId = req.developer?._id ? String(req.developer._id) : null;
  const ip =
    req.headers?.["cf-connecting-ip"] ||
    req.ip ||
    req.headers?.["x-forwarded-for"]?.split(",")[0]?.trim() ||
    "unknown";
  const publicKey =
    req.body?.public_key ||
    req.body?.publicKey ||
    req.query?.public_key ||
    req.headers?.["x-public-key"] ||
    null;

  const actor = devId ? `dev:${devId}` : `ip:${ip}`;
  return publicKey
    ? `${prefix}:${actor}:pk:${publicKey}`
    : `${prefix}:${actor}`;
}

export function createWorkerRateLimiter({
  bindingName,
  prefix,
  max,
  windowMs,
  message,
}) {
  return async (req, res, next) => {
    try {
      const key = resolveRateLimitKey(req, prefix);
      const env = getWorkerEnv();
      const binding = env?.[bindingName];

      if (binding && typeof binding.limit === "function") {
        const { success } = await binding.limit({ key });
        if (!success) {
          res.setHeader("Retry-After", "60");
          return next(new AppError(message, 429));
        }
        return next();
      }

      const result = checkFallbackBucket(key, max, windowMs);
      if (!result.success) {
        res.setHeader("Retry-After", String(result.retryAfterSec));
        return next(new AppError(message, 429));
      }
      return next();
    } catch (_err) {
      return next();
    }
  };
}

function buildLimiter({ bindingName, prefix, windowMs, max, message }) {
  if (isCloudflareWorker) {
    return createWorkerRateLimiter({
      bindingName,
      prefix,
      max,
      windowMs,
      message,
    });
  }

  return rateLimit({
    windowMs,
    max,
    message,
    handler: (req, res, next, options) => {
      next(new AppError(options.message, 429));
    },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { trustProxy: false },
  });
}

/**
 * General rate limiter for all API requests
 */
export const globalLimiter = buildLimiter({
  bindingName: "GLOBAL_LIMITER",
  prefix: "global",
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many requests from this IP, please try again after 15 minutes",
});

/**
 * Stricter rate limiter for auth-related endpoints (Login, Register, OTP)
 */
export const authLimiter = buildLimiter({
  bindingName: "AUTH_LIMITER",
  prefix: "auth",
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: "Too many authentication attempts, please try again after an hour",
});

/**
 * Dedicated limiter for developer session refresh tokens
 */
export const refreshLimiter = buildLimiter({
  bindingName: "REFRESH_LIMITER",
  prefix: "refresh",
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: "Too many token refresh requests, please try again shortly",
});

/**
 * Stricter limiter for sensitive developer actions (key rotation, test emails/webhooks)
 */
export const strictActionLimiter = buildLimiter({
  bindingName: "STRICT_ACTION_LIMITER",
  prefix: "strict",
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many sensitive requests, please try again after 15 minutes",
});
