import crypto from "crypto";
import dns from "dns/promises";
import http from "http";
import https from "https";
import net from "net";
import OAuthState from "../models/oauthState.model.js";
import { conf } from "../configs/env.js";
import { isCloudflareWorkerRuntime } from "./workerContext.js";

const HTML_ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

export function sanitizeHeaderText(value) {
  return String(value ?? "")
    .replace(/[\r\n"<>\\]/g, "")
    .trim()
    .slice(0, 120);
}

export function sanitizeHexColor(value, fallback = "#4f46e5") {
  const s = String(value ?? "").trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) ? s : fallback;
}

export function sanitizeHttpUrl(value) {
  if (!value) return "";
  try {
    const parsed = new URL(String(value).trim());
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

const ALLOWED_EMAIL_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "a",
  "ul",
  "ol",
  "li",
  "span",
  "code",
]);

function decodeHtmlEntities(value) {
  return String(value ?? "")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

/**
 * Allowlist HTML sanitizer for email template body content.
 * Runs fixed-point stripping so nested/malformed tags cannot recombine,
 * decodes HTML entities in href before validating, and drops non-http(s) URLs.
 */
export function sanitizeEmailHtml(html) {
  if (!html) return "";
  let clean = String(html);

  const sanitizePass = (input) => {
    let next = input.replace(
      /<\s*(script|style|iframe|object|embed|svg|form|noscript|template)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
      "",
    );
    next = next.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (match, tag, attrs) => {
      const lowerTag = tag.toLowerCase();
      if (!ALLOWED_EMAIL_TAGS.has(lowerTag)) return "";
      if (match.startsWith("</")) return `</${lowerTag}>`;
      if (lowerTag === "br") return "<br />";
      if (lowerTag === "a") {
        const hrefMatch = attrs.match(
          /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i,
        );
        const rawHref = hrefMatch
          ? hrefMatch[1] || hrefMatch[2] || hrefMatch[3]
          : "";
        const decodedHref = decodeHtmlEntities(rawHref);
        const safeHref = sanitizeHttpUrl(decodedHref);
        return safeHref
          ? `<a href="${escapeHtml(safeHref)}" rel="noopener noreferrer">`
          : "<a>";
      }
      return `<${lowerTag}>`;
    });
    return next;
  };

  for (let i = 0; i < 10; i++) {
    const next = sanitizePass(clean);
    if (next === clean) break;
    clean = next;
  }

  // Neutralize any stray "<" that could form a tag if combined with later text
  clean = clean.replace(/<(?![a-zA-Z/])/g, "&lt;");
  return clean;
}

export function hashToken(token) {
  return crypto
    .createHash("sha256")
    .update(String(token ?? ""))
    .digest("hex");
}

export function safeEqual(a, b) {
  const bufA = Buffer.from(String(a ?? ""), "utf8");
  const bufB = Buffer.from(String(b ?? ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Returns a distinct secret for signing SDK end-user access tokens.
 * Uses SDK_ACCESS_TOKEN_SECRET if provided, otherwise derives a domain-separated
 * key from ACCESS_TOKEN_SECRET so developer and end-user JWTs cannot be confused.
 */
export function getSdkAccessTokenSecret() {
  const explicit = conf.sdkAccessTokenSecret;
  if (explicit) return explicit;
  return crypto
    .createHmac("sha256", conf.accessTokenSecret)
    .update("authsphere:sdk-access-token:v1")
    .digest("hex");
}

export function getAuthCookieOptions(maxAgeMs, req) {
  const host = req?.headers?.host || "";
  const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  const isHttps =
    Boolean(req?.secure) ||
    req?.headers?.["x-forwarded-proto"] === "https" ||
    conf.baseUrl.startsWith("https://") ||
    conf.isVercel;
  const useCrossSiteSecure = conf.isProduction && (isHttps || !isLocalHost);
  return {
    httpOnly: true,
    secure: useCrossSiteSecure,
    sameSite: useCrossSiteSecure ? "none" : "lax",
    maxAge: maxAgeMs,
  };
}

/**
 * Parse duration strings like "1d", "15m", "10d", "3600" into milliseconds.
 */
export function parseExpiryToMs(expiry, fallbackMs) {
  if (!expiry) return fallbackMs;
  const s = String(expiry).trim();
  if (/^\d+$/.test(s)) return Number(s) * 1000;
  const match = s.match(/^(\d+)([smhd])$/i);
  if (!match) return fallbackMs;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * multipliers[unit];
}

function ipv4ToInt(ip) {
  return ip
    .split(".")
    .reduce((acc, octet) => ((acc << 8) | Number(octet)) >>> 0, 0);
}

function isPrivateIPv4(ip) {
  const n = ipv4ToInt(ip);
  const inRange = (cidrBase, prefixLen) => {
    const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
    return (n & mask) === (ipv4ToInt(cidrBase) & mask);
  };
  return (
    inRange("0.0.0.0", 8) || // Unspecified / current network
    inRange("10.0.0.0", 8) || // RFC1918
    inRange("100.64.0.0", 10) || // CGNAT
    inRange("127.0.0.0", 8) || // Loopback
    inRange("169.254.0.0", 16) || // Link-local / cloud metadata
    inRange("172.16.0.0", 12) || // RFC1918
    inRange("192.0.0.0", 24) || // IETF protocol
    inRange("192.0.2.0", 24) || // TEST-NET-1
    inRange("192.168.0.0", 16) || // RFC1918
    inRange("198.18.0.0", 15) || // Benchmarking
    inRange("198.51.100.0", 24) || // TEST-NET-2
    inRange("203.0.113.0", 24) || // TEST-NET-3
    inRange("224.0.0.0", 4) || // Multicast
    inRange("240.0.0.0", 4) // Reserved / broadcast
  );
}

export function isPrivateOrReservedIp(ip) {
  const normalized = String(ip ?? "")
    .trim()
    .toLowerCase();
  const family = net.isIP(normalized);
  if (family === 4) return isPrivateIPv4(normalized);
  if (family === 6) {
    if (normalized === "::" || normalized === "::1") return true;
    // IPv4-mapped IPv6 address (e.g., ::ffff:127.0.0.1)
    const mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIPv4(mapped[1]);
    // Hex-encoded IPv4-mapped (e.g., ::ffff:7f00:1)
    if (normalized.startsWith("::ffff:")) return true;
    // Unique local (fc00::/7), link-local (fe80::/10), multicast (ff00::/8)
    const firstHextet = parseInt(normalized.split(":")[0] || "0", 16);
    if (firstHextet >= 0xfc00 && firstHextet <= 0xfdff) return true;
    if (firstHextet >= 0xfe80 && firstHextet <= 0xfebf) return true;
    if (firstHextet >= 0xff00) return true;
    return false;
  }
  return true; // Reject unparseable values
}

export function isObviouslyUnsafeWebhookUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return true;
    }
    const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (
      !hostname ||
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal")
    ) {
      return true;
    }
    if (net.isIP(hostname)) {
      return isPrivateOrReservedIp(hostname);
    }
    return false;
  } catch {
    return true;
  }
}

async function resolveWorkerDnsViaDoh(hostname) {
  const queryType = async (type) => {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=${type}`,
      {
        headers: { Accept: "application/dns-json" },
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    return Array.isArray(data?.Answer)
      ? data.Answer.map((a) => a?.data).filter(Boolean)
      : [];
  };

  const [v4, v6] = await Promise.all([queryType("A"), queryType("AAAA")]);
  return [
    ...v4
      .filter((ip) => net.isIP(ip) === 4)
      .map((address) => ({ address, family: 4 })),
    ...v6
      .filter((ip) => net.isIP(ip) === 6)
      .map((address) => ({ address, family: 6 })),
  ];
}

async function resolveHostnameAddresses(hostname) {
  if (!isCloudflareWorkerRuntime()) {
    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    return records.map((r) => ({ address: r.address, family: r.family }));
  }

  const results = [];
  let hadUnsupportedError = false;

  const tryResolve = async (resolver, family) => {
    try {
      const addrs = await resolver(hostname);
      for (const address of addrs || []) {
        if (net.isIP(address)) {
          results.push({ address, family });
        }
      }
    } catch (err) {
      if (/not implemented/i.test(err?.message || "")) {
        hadUnsupportedError = true;
      }
    }
  };

  await Promise.all([
    tryResolve(dns.resolve4.bind(dns), 4),
    tryResolve(dns.resolve6.bind(dns), 6),
  ]);

  if (results.length === 0 && hadUnsupportedError) {
    return await resolveWorkerDnsViaDoh(hostname);
  }
  return results;
}

export async function assertSafeWebhookUrl(rawUrl) {
  if (isObviouslyUnsafeWebhookUrl(rawUrl)) {
    throw new Error("Webhook URL targets a disallowed host or protocol");
  }
  const parsed = new URL(rawUrl);
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
  const ipFamily = net.isIP(hostname);
  if (ipFamily) {
    return {
      url: parsed,
      addresses: [{ address: hostname, family: ipFamily }],
    };
  }

  const records = await resolveHostnameAddresses(hostname);
  if (!records || records.length === 0) {
    throw new Error("Webhook hostname could not be resolved");
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error("Webhook URL resolves to a private or reserved IP");
    }
  }
  return {
    url: parsed,
    addresses: records,
  };
}

/**
 * Creates HTTP/HTTPS agents pinned to the already-validated IP addresses
 * returned by assertSafeWebhookUrl, closing the DNS rebinding TOCTOU gap
 * while keeping normal TLS hostname verification intact.
 */
export function createPinnedWebhookAgents(addresses) {
  const safeAddresses = Array.isArray(addresses) ? addresses : [];
  if (safeAddresses.length === 0) {
    throw new Error("No validated IP addresses available for webhook request");
  }

  const pinnedLookup = (_hostname, options, callback) => {
    const opts = typeof options === "function" ? {} : options || {};
    const cb = typeof options === "function" ? options : callback;
    const requestedFamily = opts.family;
    const candidates = requestedFamily
      ? safeAddresses.filter((entry) => entry.family === requestedFamily)
      : safeAddresses;

    if (candidates.length === 0) {
      return cb(new Error("No validated IP matches requested address family"));
    }
    if (opts.all) {
      return cb(null, candidates);
    }
    const chosen = candidates[0];
    return cb(null, chosen.address, chosen.family);
  };

  return {
    httpAgent: new http.Agent({ keepAlive: false, lookup: pinnedLookup }),
    httpsAgent: new https.Agent({ keepAlive: false, lookup: pinnedLookup }),
  };
}

const OAUTH_STATE_TTL_SECONDS = 10 * 60;

export async function createOAuthState(context = { type: "dev" }) {
  const nonce = crypto.randomBytes(24).toString("hex");
  const type = ["dev", "sdk", "cli"].includes(context.type)
    ? context.type
    : "dev";

  await OAuthState.create({
    nonce: hashToken(nonce),
    type,
    sdkRequest: context.sdk_request || context.sdkRequest || null,
    expiresAt: new Date(Date.now() + OAUTH_STATE_TTL_SECONDS * 1000),
  });

  return nonce;
}

export async function consumeOAuthState(state) {
  if (!state || typeof state !== "string" || !/^[a-f0-9]{48}$/.test(state)) {
    return null;
  }

  const record = await OAuthState.findOneAndDelete({
    nonce: hashToken(state),
    expiresAt: { $gt: new Date() },
  }).lean();

  if (!record) return null;

  return {
    type: record.type,
    sdkRequest: record.sdkRequest || null,
    createdAt: record.createdAt ? new Date(record.createdAt).getTime() : null,
  };
}

export function buildAllowedOrigins() {
  const raw = [
    ...(conf.corsOrigin && conf.corsOrigin !== "*"
      ? conf.corsOrigin.split(",")
      : []),
    conf.frontendUrl,
    conf.cliUrl,
  ]
    .map((o) => (o || "").trim())
    .filter(Boolean);
  return [...new Set(raw)];
}

export const SDK_PATH_RE = /^\/sdk(\/|$)/;

/**
 * Resolves CORS headers for an incoming request origin without database I/O.
 * Returns `{}` when no Origin header is present, `null` when disallowed, or
 * a header map (baseline permissive headers for `/sdk/*`, refined later by sdkCors).
 */
export function resolveCorsHeaders(origin, pathname = "") {
  if (!origin) return {};

  const allowedOrigins = buildAllowedOrigins();
  const isLocalDevOrigin =
    !conf.isProduction &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const isTrusted = allowedOrigins.includes(origin) || isLocalDevOrigin;

  if (SDK_PATH_RE.test(pathname)) {
    const headers = {
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,PATCH,OPTIONS",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, X-Requested-With, X-Public-Key",
    };
    if (isTrusted) {
      headers["Access-Control-Allow-Origin"] = origin;
      headers["Access-Control-Allow-Credentials"] = "true";
      headers.Vary = "Origin";
    } else {
      headers["Access-Control-Allow-Origin"] = "*";
    }
    return headers;
  }

  if (!isTrusted) {
    return null;
  }

  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,PATCH,OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, X-Requested-With",
    Vary: "Origin",
  };
}
