import crypto from "crypto";
import Project from "../models/project.model.js";
import logger from "./logger.js";
import {
  isObviouslyUnsafeWebhookUrl,
  assertSafeWebhookUrl,
} from "./security.js";

const isCloudflareWorker =
  typeof caches !== "undefined" || typeof WebSocketPair !== "undefined";

/**
 * Sends a webhook notification to the registered URL
 * @param {string} projectId - The ID of the project
 * @param {string} event - The event type (e.g., 'user.registered')
 * @param {Object} data - The payload data
 */
export const triggerWebhook = async (projectId, event, data) => {
  try {
    const project =
      await Project.findById(projectId).select("+webhooks.secret");
    if (!project || !project.webhooks || project.webhooks.length === 0) return;

    const payload = {
      event,
      timestamp: new Date().toISOString(),
      projectId: project._id,
      data,
    };

    const payloadString = JSON.stringify(payload);

    const promises = project.webhooks
      .filter((webhook) => webhook.isActive && webhook.events.includes(event))
      .map(async (webhook) => {
        try {
          if (isCloudflareWorker) {
            if (isObviouslyUnsafeWebhookUrl(webhook.url)) {
              throw new Error(
                "Webhook URL targets a disallowed host or protocol",
              );
            }
          } else {
            await assertSafeWebhookUrl(webhook.url);
          }

          // Generate signature
          const signature = crypto
            .createHmac("sha256", webhook.secret)
            .update(payloadString)
            .digest("hex");

          const res = await fetch(webhook.url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-AuthSphere-Signature": signature,
              "X-AuthSphere-Event": event,
            },
            body: payloadString,
            redirect: "manual",
            signal: AbortSignal.timeout(5000),
          });

          if (!res.ok) {
            throw new Error(`Webhook responded with HTTP ${res.status}`);
          }

          logger.info(`Webhook sent successfully`, { url: webhook.url, event });
        } catch (error) {
          logger.error(`Webhook delivery failed`, {
            url: webhook.url,
            event,
            error: error.message,
          });
        }
      });

    await Promise.all(promises);
  } catch (error) {
    logger.error("Critical: Failed to trigger webhooks", {
      error: error.message,
    });
  }
};
