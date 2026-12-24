import { createServer } from "http";
import jwt from "jsonwebtoken";
import { conf, validateEnv } from "./configs/env.js";
import { httpServerHandler } from "cloudflare:node";
import app from "./app.js";
import connectDB, { acquireDB, closeDB } from "./database/connectDB.js";
import Project from "./models/project.model.js";
import { logStartup } from "./utils/startup.js";
import { initSocket } from "./services/core/socket.service.js";
import { WebSocketManager } from "./services/core/socket.do.js";
import logger from "./utils/logger.js";

const parseCookieHeader = (header) => {
  if (!header) return {};
  return header.split(";").reduce((acc, pair) => {
    const idx = pair.indexOf("=");
    if (idx === -1) return acc;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    try {
      acc[key] = decodeURIComponent(val);
    } catch {
      acc[key] = val;
    }
    return acc;
  }, {});
};

const extractWsToken = (request, url) => {
  const queryToken = url.searchParams.get("token");
  if (queryToken) {
    return queryToken.startsWith("Bearer ") ? queryToken.slice(7) : queryToken;
  }

  const authHeader = request.headers.get("Authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  const cookies = parseCookieHeader(request.headers.get("Cookie"));
  return cookies.accessToken || null;
};

const startServer = async () => {
  let httpServer;
  try {
    validateEnv();
    await connectDB();

    httpServer = createServer(app);
    initSocket(httpServer);

    httpServer.listen(conf.port, () => {
      logStartup(conf.port);
    });
  } catch (error) {
    logger.error("✖ Server failed to start", {
      error: error.message,
      stack: error.stack,
    });
    process.exit(1);
  }

  // Graceful Shutdown
  const shutdown = async (signal) => {
    logger.info(`${signal} signal received: closing HTTP server...`);
    if (httpServer) {
      httpServer.close(async () => {
        logger.info("HTTP server closed");
        await closeDB();
        process.exit(0);
      });
    } else {
      await closeDB();
      process.exit(0);
    }
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
};

const isCloudflareWorker =
  typeof caches !== "undefined" || typeof WebSocketPair !== "undefined";

if (!isCloudflareWorker) {
  startServer();
} else {
  app.listen(conf.port);
}

export { WebSocketManager };

// httpServerHandler expects the matching port
const handler = httpServerHandler({ port: conf.port });

export default {
  async fetch(request, env, ctx) {
    globalThis.workerEnv = env;
    globalThis.workerCtx = ctx;

    const url = new URL(request.url);
    if (url.pathname === "/ws") {
      const projectId = url.searchParams.get("projectId");
      if (!projectId) {
        return new Response("Missing projectId", { status: 400 });
      }
      if (!/^[a-f\d]{24}$/i.test(projectId)) {
        return new Response("Invalid projectId format", { status: 400 });
      }
      if (!env.WEBSOCKET_DO) {
        return new Response("Durable Object not bound", { status: 500 });
      }

      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected Upgrade: websocket", { status: 426 });
      }

      const token = extractWsToken(request, url);
      if (!token) {
        return new Response("Authentication required", { status: 401 });
      }

      let decoded;
      try {
        decoded = jwt.verify(token, conf.accessTokenSecret);
      } catch {
        return new Response("Invalid or expired token", { status: 401 });
      }

      let release;
      try {
        release = await acquireDB();
        const project = await Project.findOne({
          _id: projectId,
          developer: decoded._id,
        })
          .select("_id")
          .lean();

        if (!project) {
          return new Response("Unauthorized for this project", { status: 403 });
        }
      } catch (err) {
        logger.error("WebSocket auth check failed", { error: err.message });
        return new Response("Service unavailable", { status: 503 });
      } finally {
        if (release) ctx.waitUntil(release());
      }

      const id = env.WEBSOCKET_DO.idFromName(String(projectId));
      const stub = env.WEBSOCKET_DO.get(id);
      return stub.fetch(request);
    }

    // Do NOT call connectDB() here — this runs in the Worker isolate.
    // The Mongoose connection is managed inside the Express middleware (app.js)
    // in the same httpServerHandler context where route queries execute.
    return handler.fetch(request, env, ctx);
  },
};
