import crypto from "crypto";
import http from "http";
import https from "https";
import Project from "../models/project.model.js";
import logger from "./logger.js";
import { assertSafeWebhookUrl, createPinnedWebhookAgents } from "./security.js";
import { isCloudflareWorkerRuntime, runInBackground } from "./workerContext.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const sendNodePinnedPost = (parsedUrl, addresses, headers, body, timeoutMs) =>
  new Promise((resolve, reject) => {
    const { httpAgent, httpsAgent } = createPinnedWebhookAgents(addresses);
    const isHttps = parsedUrl.protocol === "https:";
    const transport = isHttps ? https : http;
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
        const MAX_BODY = 4096;
        res.on("data", (chunk) => {
          if (total < MAX_BODY) {
            chunks.push(chunk);
            total += chunk.length;
          }
        });
        res.on("end", () => {
          const responseBody = Buffer.concat(chunks).toString("utf8");
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode || 0,
            statusText: res.statusMessage || "",
            body: responseBody,
          });
        });
      },
    );

    req.on("timeout", () => {
      req.destroy(new Error(`Webhook request timed out after ${timeoutMs}ms`));
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });

/**
 * Signs, SSRF-checks (including DNS resolution and Node socket pinning),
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
        ? await fetch(parsedUrl.toString(), {
            method: "POST",
            headers,
            body: payloadString,
            redirect: "manual",
            signal: AbortSignal.timeout(timeoutMs),
          }).then(async (res) => ({
            ok: res.ok,
            status: res.status,
            statusText: res.statusText,
            body: res.ok ? "" : await res.text().catch(() => ""),
          }))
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
