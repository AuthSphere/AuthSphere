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
    let requestWritten = false;
    const done = (err, val) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (!socket.destroyed) socket.destroy();
      if (err) {
        err.requestWritten = requestWritten;
        reject(err);
      } else {
        resolve(val);
      }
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
      requestWritten = true;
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
  const deadline = Date.now() + timeoutMs;
  let lastError;
  for (const addr of addresses) {
    if (!addr?.address) continue;
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      break;
    }
    try {
      return await sendPinnedSocketAttempt(
        parsedUrl,
        addr,
        headers,
        body,
        remainingMs,
      );
    } catch (err) {
      lastError = err;
      if (err.requestWritten) {
        throw err;
      }
    }
  }
  throw (
    lastError || new Error(`Webhook request timed out after ${timeoutMs}ms`)
  );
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
        ? await sendPinnedSocketPost(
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
  const projectLookup = Project.findById(projectId)
    .select("+webhooks.secret")
    .lean()
    .catch((error) => {
      logger.error("Failed to load project for webhook", {
        error: error.message,
      });
      return null;
    });

  // Only keep the per-request DB connection alive until webhook config lookup settles.
  runInBackground(projectLookup, null, { needsDb: true });

  const deliveryWork = (async () => {
    try {
      const project = await projectLookup;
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

  return runInBackground(
    deliveryWork,
    (err) => {
      logger.error("Background webhook task failed", { error: err.message });
    },
    { needsDb: false },
  );
};
