import crypto from "crypto";
import http from "http";
import https from "https";
import net from "net";
import tls from "tls";
import Project from "../models/project.model.js";
import logger from "./logger.js";
import { assertSafeWebhookUrl, createPinnedWebhookAgents } from "./security.js";
import { isCloudflareWorkerRuntime, runInBackground } from "./workerContext.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const MAX_RESPONSE_BODY = 4096;
const MAX_SOCKET_BUFFER_BYTES = MAX_RESPONSE_BODY + 8192;

const CF_IPV4_RAW = [
  "173.245.48.0/20",
  "103.21.244.0/22",
  "103.22.200.0/22",
  "103.31.4.0/22",
  "141.101.64.0/18",
  "108.162.192.0/18",
  "190.93.240.0/20",
  "188.114.96.0/20",
  "197.234.240.0/22",
  "198.41.128.0/17",
  "162.158.0.0/15",
  "104.16.0.0/13",
  "104.24.0.0/14",
  "172.64.0.0/13",
  "131.0.72.0/22",
];

const CF_IPV6_RAW = [
  "2400:cb00::/32",
  "2606:4700::/32",
  "2803:f800::/32",
  "2405:b500::/32",
  "2405:8100::/32",
  "2a06:98c0::/29",
  "2c0f:f248::/32",
];

const parseIpv4ToUint32 = (ip) => {
  const parts = String(ip || "").split(".");
  if (parts.length !== 4) return null;
  let val = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    val = ((val << 8) | n) >>> 0;
  }
  return val;
};

const parseIpv6ToBigInt = (ip) => {
  const clean = String(ip || "")
    .split("%")[0]
    .toLowerCase();
  const [leftRaw, rightRaw, ...extra] = clean.split("::");
  if (extra.length > 0) return null;

  const expandHalf = (half) => {
    if (!half) return [];
    const tokens = half.split(":");
    const last = tokens[tokens.length - 1];
    if (last && last.includes(".")) {
      const v4 = parseIpv4ToUint32(last);
      if (v4 === null) return null;
      tokens.pop();
      tokens.push(((v4 >>> 16) & 0xffff).toString(16));
      tokens.push((v4 & 0xffff).toString(16));
    }
    return tokens;
  };

  const left = expandHalf(leftRaw);
  const right = rightRaw !== undefined ? expandHalf(rightRaw) : [];
  if (!left || !right) return null;

  const missing = rightRaw !== undefined ? 8 - (left.length + right.length) : 0;
  if (missing < 0 || (rightRaw === undefined && left.length !== 8)) {
    return null;
  }
  const groups = [
    ...left,
    ...Array.from({ length: missing }, () => "0"),
    ...right,
  ];
  if (groups.length !== 8) return null;

  let out = 0n;
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    out = (out << 16n) | BigInt(parseInt(g, 16));
  }
  return out;
};

const CF_IPV4_CIDRS = CF_IPV4_RAW.map((cidr) => {
  const [baseStr, prefixStr] = cidr.split("/");
  const prefix = Number(prefixStr);
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return { base: (parseIpv4ToUint32(baseStr) & mask) >>> 0, mask };
});

const CF_IPV6_CIDRS = CF_IPV6_RAW.map((cidr) => {
  const [baseStr, prefixStr] = cidr.split("/");
  const shift = 128n - BigInt(prefixStr);
  return { baseShifted: parseIpv6ToBigInt(baseStr) >> shift, shift };
});

export const isCloudflareProxyIp = (ip) => {
  const v4 = parseIpv4ToUint32(ip);
  if (v4 !== null) {
    return CF_IPV4_CIDRS.some(({ base, mask }) => (v4 & mask) >>> 0 === base);
  }
  const v6 = parseIpv6ToBigInt(ip);
  if (v6 !== null) {
    if (v6 >= 0xffff00000000n && v6 <= 0xffffffffffffn) {
      const mappedV4 = Number(v6 & 0xffffffffn);
      if (
        CF_IPV4_CIDRS.some(({ base, mask }) => (mappedV4 & mask) >>> 0 === base)
      ) {
        return true;
      }
    }
    return CF_IPV6_CIDRS.some(
      ({ baseShifted, shift }) => v6 >> shift === baseShifted,
    );
  }
  return false;
};

const decodeChunkedBody = (raw) => {
  let out = "";
  let idx = 0;
  while (idx < raw.length) {
    const lineEnd = raw.indexOf("\r\n", idx);
    if (lineEnd === -1) break;
    const sizeHex = raw.slice(idx, lineEnd).split(";")[0].trim();
    const size = parseInt(sizeHex, 16);
    if (!Number.isFinite(size) || size <= 0) break;
    const start = lineEnd + 2;
    out += raw.slice(start, start + size);
    idx = start + size + 2;
  }
  return out;
};

export const parseRawHttpResponse = (raw) => {
  let offset = 0;
  while (offset < raw.length) {
    const sepIdx = raw.indexOf("\r\n\r\n", offset);
    if (sepIdx === -1) {
      throw new Error("Malformed HTTP response from webhook target");
    }
    const head = raw.slice(offset, sepIdx);
    const lines = head.split("\r\n");
    const statusLine = lines[0] || "";
    const statusMatch = statusLine.match(/^HTTP\/\d\.\d\s+(\d{3})\s*(.*)$/i);
    if (!statusMatch) {
      throw new Error("Invalid HTTP status line from webhook target");
    }
    const status = Number(statusMatch[1]);
    const statusText = (statusMatch[2] || "").trim();

    if (status >= 100 && status < 200) {
      offset = sepIdx + 4;
      continue;
    }

    let resBody = raw.slice(sepIdx + 4);
    if (/transfer-encoding:\s*chunked/i.test(head)) {
      resBody = decodeChunkedBody(resBody);
    }
    return {
      ok: status >= 200 && status < 300,
      status,
      statusText,
      body: resBody.slice(0, MAX_RESPONSE_BODY),
    };
  }
  throw new Error("Incomplete HTTP response after interim status");
};

/**
 * Sends a single HTTP/HTTPS POST directly to one validated IP address using
 * node:net / node:tls (no secondary DNS resolution; TLS verifies parsedUrl.hostname).
 */
const sendPinnedSocketAttempt = (parsedUrl, chosen, headers, body, timeoutMs) =>
  new Promise((resolve, reject) => {
    const isHttps = parsedUrl.protocol === "https:";
    const port = parsedUrl.port ? Number(parsedUrl.port) : isHttps ? 443 : 80;
    const pathTarget = `${parsedUrl.pathname || "/"}${parsedUrl.search || ""}`;
    const bodyBytes = Buffer.byteLength(body, "utf8");

    const headerLines = [
      `POST ${pathTarget} HTTP/1.1`,
      `Host: ${parsedUrl.host}`,
      `Connection: close`,
      `Content-Length: ${bodyBytes}`,
      ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`),
      "",
      "",
    ].join("\r\n");

    let settled = false;
    const done = (err, val) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (!socket.destroyed) socket.destroy();
      if (err) reject(err);
      else resolve(val);
    };

    const socket = isHttps
      ? tls.connect({
          host: chosen.address,
          port,
          servername: parsedUrl.hostname,
          rejectUnauthorized: true,
        })
      : net.connect({ host: chosen.address, port });

    const timer = setTimeout(() => {
      done(new Error(`Webhook request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    const chunks = [];
    let totalBytes = 0;

    socket.on("data", (chunk) => {
      if (totalBytes < MAX_SOCKET_BUFFER_BYTES) {
        chunks.push(chunk);
        totalBytes += chunk.length;
      }
    });

    socket.on("error", (err) => done(err));

    socket.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        done(null, parseRawHttpResponse(raw));
      } catch (parseErr) {
        done(parseErr);
      }
    });

    socket.on("close", (hadError) => {
      if (!settled && hadError) {
        done(new Error("Webhook socket closed with error"));
      } else if (!settled && chunks.length === 0) {
        done(new Error("Webhook connection closed before response"));
      }
    });

    const connectEvent = isHttps ? "secureConnect" : "connect";
    socket.once(connectEvent, () => {
      socket.write(headerLines + body);
    });
  });

export const sendPinnedSocketPost = async (
  parsedUrl,
  addresses,
  headers,
  body,
  timeoutMs,
) => {
  if (!Array.isArray(addresses) || addresses.length === 0) {
    throw new Error("No validated IP address for webhook target");
  }
  let lastError;
  for (const addr of addresses) {
    if (!addr?.address) continue;
    try {
      return await sendPinnedSocketAttempt(
        parsedUrl,
        addr,
        headers,
        body,
        timeoutMs,
      );
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("All validated webhook IP addresses failed");
};

const sendWorkerFetchPost = async (parsedUrl, headers, body, timeoutMs) => {
  const res = await fetch(parsedUrl.toString(), {
    method: "POST",
    headers,
    body,
    redirect: "manual",
    signal: AbortSignal.timeout(timeoutMs),
  });
  let text = "";
  if (res.body?.getReader) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let bytes = 0;
    try {
      while (bytes < MAX_RESPONSE_BODY) {
        const { done, value } = await reader.read();
        if (done) break;
        const remaining = MAX_RESPONSE_BODY - bytes;
        const chunk =
          value.byteLength > remaining ? value.subarray(0, remaining) : value;
        text += decoder.decode(chunk, { stream: true });
        bytes += chunk.byteLength;
      }
      text += decoder.decode();
    } finally {
      await reader.cancel().catch(() => {});
    }
  } else if (typeof res.text === "function") {
    text = (await res.text()).slice(0, MAX_RESPONSE_BODY);
  }
  return {
    ok: res.ok,
    status: res.status,
    statusText: res.statusText || "",
    body: text,
  };
};

const isCloudflareSocketRestrictedError = (err) =>
  /cloudflare|proxy request failed|disallowed|forbidden/i.test(
    err?.message || "",
  );

const sendWorkerWebhookRequest = async (
  parsedUrl,
  addresses,
  headers,
  body,
  timeoutMs,
) => {
  const directAddresses = (addresses || []).filter(
    (entry) => entry?.address && !isCloudflareProxyIp(entry.address),
  );
  // Workers blocks raw TCP sockets to Cloudflare IP ranges (e.g. workers.dev).
  // Once assertSafeWebhookUrl confirms all DNS records are public Cloudflare IPs,
  // deliver via native fetch with manual redirects.
  if (directAddresses.length === 0) {
    return sendWorkerFetchPost(parsedUrl, headers, body, timeoutMs);
  }
  try {
    return await sendPinnedSocketPost(
      parsedUrl,
      directAddresses,
      headers,
      body,
      timeoutMs,
    );
  } catch (err) {
    if (isCloudflareSocketRestrictedError(err)) {
      return sendWorkerFetchPost(parsedUrl, headers, body, timeoutMs);
    }
    throw err;
  }
};

export const sendNodePinnedPost = (
  parsedUrl,
  addresses,
  headers,
  body,
  timeoutMs,
) =>
  new Promise((resolve, reject) => {
    const { httpAgent, httpsAgent } = createPinnedWebhookAgents(addresses);
    const isHttps = parsedUrl.protocol === "https:";
    const transport = isHttps ? https : http;

    let settled = false;
    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve(val);
    };

    const req = transport.request(
      parsedUrl,
      {
        method: "POST",
        headers: {
          ...headers,
          "Content-Length": Buffer.byteLength(body, "utf8"),
        },
        agent: isHttps ? httpsAgent : httpAgent,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        let total = 0;
        res.on("data", (chunk) => {
          if (total < MAX_RESPONSE_BODY) {
            chunks.push(chunk);
            total += chunk.length;
          }
        });
        res.on("error", (err) => finish(err));
        res.on("end", () => {
          const responseBody = Buffer.concat(chunks).toString("utf8");
          finish(null, {
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode || 0,
            statusText: res.statusMessage || "",
            body: responseBody,
          });
        });
        res.on("close", () => {
          if (!res.complete) {
            finish(new Error("Webhook response stream aborted prematurely"));
          }
        });
      },
    );

    req.on("timeout", () => {
      req.destroy(new Error(`Webhook request timed out after ${timeoutMs}ms`));
    });
    req.on("error", (err) => finish(err));
    req.write(body);
    req.end();
  });

/**
 * Signs, SSRF-checks (including DNS resolution and IP-pinned connection),
 * and delivers a single webhook HTTP POST with optional bounded retries.
 */
export const deliverWebhookRequest = async ({
  url,
  secret,
  event,
  payload,
  deliveryId,
  retries = 0,
  timeoutMs = 5000,
}) => {
  const { url: parsedUrl, addresses } = await assertSafeWebhookUrl(url);

  const payloadString = JSON.stringify(payload);
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payloadString)
    .digest("hex");

  const headers = {
    "Content-Type": "application/json",
    "X-AuthSphere-Signature": signature,
    "X-AuthSphere-Event": event,
    ...(deliveryId ? { "X-AuthSphere-Delivery": deliveryId } : {}),
  };

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = isCloudflareWorkerRuntime()
        ? await sendWorkerWebhookRequest(
            parsedUrl,
            addresses,
            headers,
            payloadString,
            timeoutMs,
          )
        : await sendNodePinnedPost(
            parsedUrl,
            addresses,
            headers,
            payloadString,
            timeoutMs,
          );

      if (response.ok) {
        return response;
      }

      const statusErr = new Error(
        `Webhook responded with HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}`,
      );
      statusErr.status = response.status;
      statusErr.statusText = response.statusText;
      statusErr.responseBody = response.body || null;

      // Do not retry client 4xx or manual redirect 3xx responses
      if (response.status >= 300 && response.status < 500) {
        throw statusErr;
      }
      lastError = statusErr;
    } catch (err) {
      if (err.status >= 300 && err.status < 500) {
        throw err;
      }
      lastError = err;
    }

    if (attempt < retries) {
      await sleep(300 * (attempt + 1));
    }
  }

  throw lastError;
};

/**
 * Dispatches webhook notifications for a project event in the background
 * (bound to ctx.waitUntil on Cloudflare Workers).
 */
export const triggerWebhook = (projectId, event, data) => {
  const work = (async () => {
    try {
      const project =
        await Project.findById(projectId).select("+webhooks.secret");
      if (!project || !project.webhooks || project.webhooks.length === 0) {
        return;
      }

      const payload = {
        event,
        timestamp: new Date().toISOString(),
        projectId: project._id,
        data,
      };

      const targets = project.webhooks.filter(
        (webhook) => webhook.isActive && webhook.events.includes(event),
      );

      await Promise.all(
        targets.map(async (webhook) => {
          try {
            await deliverWebhookRequest({
              url: webhook.url,
              secret: webhook.secret,
              event,
              payload,
              deliveryId: crypto.randomUUID(),
              retries: 2,
            });
            logger.info("Webhook sent successfully", {
              url: webhook.url,
              event,
            });
          } catch (error) {
            logger.error("Webhook delivery failed", {
              url: webhook.url,
              event,
              error: error.message,
            });
          }
        }),
      );
    } catch (error) {
      logger.error("Critical: Failed to trigger webhooks", {
        error: error.message,
      });
    }
  })();

  return runInBackground(work, (err) => {
    logger.error("Background webhook task failed", { error: err.message });
  });
};
