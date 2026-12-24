import logger from "../../utils/logger.js";

export const initSocket = (_server) => {
  logger.info(
    "Socket initialization skipped (using Cloudflare Durable Objects)",
  );
  return null;
};

/**
 * Broadcast an event to all WebSocket clients connected to a project's DO.
 * Accepts either (projectId, event, data) — reading globalThis.workerEnv —
 * or (env, projectId, event, data).
 */
export const emitEvent = async (arg1, arg2, arg3, arg4) => {
  let env;
  let projectId;
  let event;
  let data;

  if (arg1 && typeof arg1 === "object" && "WEBSOCKET_DO" in arg1) {
    env = arg1;
    projectId = arg2;
    event = arg3;
    data = arg4;
  } else {
    env = globalThis.workerEnv;
    projectId = arg1;
    event = arg2;
    data = arg3;
  }

  if (!projectId) {
    logger.warn(`emitEvent skipped: missing projectId for event ${event}`);
    return;
  }

  const payload = {
    event,
    data: {
      ...data,
      timestamp: new Date().toISOString(),
    },
  };

  if (!env?.WEBSOCKET_DO) {
    logger.warn(`WEBSOCKET_DO not found. Event ${event} not sent.`);
    return;
  }

  try {
    const id = env.WEBSOCKET_DO.idFromName(String(projectId));
    const stub = env.WEBSOCKET_DO.get(id);

    await stub.fetch("http://internal/broadcast", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    logger.info(`Broadcasted event ${event} to project ${projectId} via DO`);
  } catch (err) {
    logger.error("Failed to broadcast via DO:", {
      error: err.message,
      stack: err.stack,
    });
  }
};

export const getIO = () => null;
