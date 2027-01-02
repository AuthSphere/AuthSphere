import { format } from "date-fns";
import { KeyRound, LogIn, UserMinus, UserPlus } from "lucide-react";

export const AVAILABLE_EVENTS = [
  {
    id: "user.registered",
    label: "User Registered",
    description: "Fires after a new end-user completes registration.",
    badgeClass: "border-sky-500/25 bg-sky-500/10 text-sky-300",
    iconClass: "border-sky-500/20 bg-sky-500/10 text-sky-400",
    Icon: UserPlus,
  },
  {
    id: "user.login",
    label: "User Login",
    description: "Fires when an authorization code is exchanged for tokens.",
    badgeClass: "border-emerald-500/25 bg-emerald-500/10 text-emerald-300",
    iconClass: "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
    Icon: LogIn,
  },
  {
    id: "user.deleted",
    label: "User Deleted",
    description: "Fires when an end-user account is removed from this project.",
    badgeClass: "border-rose-500/25 bg-rose-500/10 text-rose-300",
    iconClass: "border-rose-500/20 bg-rose-500/10 text-rose-400",
    Icon: UserMinus,
  },
  {
    id: "api_key.rotated",
    label: "API Key Rotated",
    description: "Fires when project SDK public or private keys are rotated.",
    badgeClass: "border-amber-500/25 bg-amber-500/10 text-amber-300",
    iconClass: "border-amber-500/20 bg-amber-500/10 text-amber-400",
    Icon: KeyRound,
  },
];

export const DELIVERY_HEADERS = [
  {
    name: "X-AuthSphere-Signature",
    value: "<hex HMAC-SHA256>",
    color: "text-violet-300",
  },
  {
    name: "X-AuthSphere-Event",
    value: "user.registered | user.login | ...",
    color: "text-sky-300",
  },
  {
    name: "X-AuthSphere-Delivery",
    value: "<uuid> (or test)",
    color: "text-emerald-300",
  },
  {
    name: "Content-Type",
    value: "application/json",
    color: "text-zinc-300",
  },
];

const isDisallowedPrivateHost = (hostname) => {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host === "::" ||
    host === "::1" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map(Number);
    if (octets.some((n) => n < 0 || n > 255)) return true;
    const [a, b] = octets;
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }

  return false;
};

export const validateWebhookUrl = (raw) => {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "Enter a destination webhook URL.";
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "Webhook URL must start with https:// or http://.";
    }
    if (isDisallowedPrivateHost(parsed.hostname)) {
      return "Loopback and private/local hosts are blocked by SSRF policy.";
    }
    return "";
  } catch {
    return "Enter a valid URL (for example https://api.yourapp.com/webhooks/authsphere).";
  }
};

export const buildSamplePayload = (eventId, projectId) => {
  const ts = "2026-12-31T09:20:00.000Z";
  const pid = projectId || "6b32482ac4ef8f5985aa5c4d";

  switch (eventId) {
    case "user.login":
      return {
        event: "user.login",
        timestamp: ts,
        projectId: pid,
        data: {
          userId: "67a9f2d8c4ef8f5985aa9102",
          email: "alice@example.com",
          username: "alice",
          provider: "google",
          ip: "203.0.113.42",
          timestamp: ts,
        },
      };
    case "user.deleted":
      return {
        event: "user.deleted",
        timestamp: ts,
        projectId: pid,
        data: {
          userId: "67a9f2d8c4ef8f5985aa9102",
          email: "alice@example.com",
          projectId: pid,
        },
      };
    case "api_key.rotated":
      return {
        event: "api_key.rotated",
        timestamp: ts,
        projectId: pid,
        data: {
          projectId: pid,
          timestamp: ts,
        },
      };
    case "user.registered":
    default:
      return {
        event: "user.registered",
        timestamp: ts,
        projectId: pid,
        data: {
          userId: "67a9f2d8c4ef8f5985aa9102",
          email: "alice@example.com",
          username: "alice",
          provider: "local",
          timestamp: ts,
        },
      };
  }
};

export const VERIFY_SNIPPETS = {
  node: `import crypto from "node:crypto";
import express from "express";

const app = express();

function verifySignature(rawBody, signature, secret) {
  if (!signature || typeof signature !== "string") return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

// Preserve raw JSON bytes before middleware parses req.body
app.post(
  "/webhooks/authsphere",
  express.raw({ type: "application/json" }),
  (req, res) => {
    const signature = req.headers["x-authsphere-signature"];
    if (!verifySignature(req.body, signature, process.env.WEBHOOK_SECRET)) {
      return res.status(401).send("Invalid signature");
    }

    const payload = JSON.parse(req.body.toString("utf8"));
    console.log(payload.event, payload.data);
    return res.status(200).send("OK");
  },
);`,
  webcrypto: `export async function POST(request) {
  const rawBody = await request.text();
  const sigHex = request.headers.get("x-authsphere-signature") || "";
  if (!/^[0-9a-f]{64}$/i.test(sigHex)) {
    return new Response("Invalid signature", { status: 401 });
  }

  const sigBytes = new Uint8Array(
    sigHex.match(/.{2}/g).map((byte) => parseInt(byte, 16)),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(process.env.WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );

  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes,
    new TextEncoder().encode(rawBody),
  );
  if (!valid) return new Response("Invalid signature", { status: 401 });

  const payload = JSON.parse(rawBody);
  return Response.json({ received: payload.event });
}`,
};

export const formatDateLabel = (value) => {
  if (!value) return null;
  try {
    return format(new Date(value), "MMM d, yyyy");
  } catch {
    return null;
  }
};
