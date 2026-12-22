import axios from "axios";
import crypto from "crypto";
import Project from "../models/project.model.js";
import logger from "./logger.js";
import { assertSafeWebhookUrl, createPinnedWebhookAgents } from "./security.js";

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
          const { addresses } = await assertSafeWebhookUrl(webhook.url);
          const { httpAgent, httpsAgent } =
            createPinnedWebhookAgents(addresses);

          // Generate signature
          const signature = crypto
            .createHmac("sha256", webhook.secret)
            .update(payloadString)
            .digest("hex");

          await axios.post(webhook.url, payloadString, {
            headers: {
              "Content-Type": "application/json",
              "X-AuthSphere-Signature": signature,
              "X-AuthSphere-Event": event,
            },
            timeout: 5000, // 5 second timeout
            maxRedirects: 0, // Prevent SSRF via redirect chains
            httpAgent,
            httpsAgent,
          });

          logger.info(`Webhook sent successfully`, { url: webhook.url, event });
        } catch (error) {
          logger.error(`Webhook delivery failed`, {
            url: webhook.url,
            event,
            error: error.message,
          });
          // In a real production app, we would implement a retry queue here (e.g., BullMQ/Redis)
        }
      });

    await Promise.all(promises);
  } catch (error) {
    logger.error("Critical: Failed to trigger webhooks", {
      error: error.message,
    });
  }
};
