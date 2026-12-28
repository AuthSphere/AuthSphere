import jwt from "jsonwebtoken";
import { httpServerHandler } from "cloudflare:node";
import { conf, validateEnv } from "./configs/env.js";
import app from "./app.js";
import { acquireDB } from "./database/connectDB.js";
import Project from "./models/project.model.js";
import {
  extractWsToken,
  isAllowedWsOrigin,
} from "./services/core/socket.service.js";
import { WebSocketManager } from "./services/core/socket.do.js";
import logger from "./utils/logger.js";
import { resolveCorsHeaders } from "./utils/security.js";
import {
  attachWorkerRequestContext,
  runWithWorkerContext,
} from "./utils/workerContext.js";

app.listen(conf.port);

export { WebSocketManager };

const handler = httpServerHandler({ port: conf.port });

export default {
  async fetch(request, env, ctx) {
    return runWithWorkerContext(env, ctx, async () => {
      const url = new URL(request.url);
      if (url.pathname === "/ws") {
        try {
          validateEnv();
        } catch (err) {
          logger.error("WebSocket env check failed", { error: err.message });
          return new Response("Server configuration incomplete", {
            status: 500,
          });
        }

        const origin = request.headers.get("Origin");
        if (!isAllowedWsOrigin(origin)) {
          return new Response("Origin not allowed", { status: 403 });
        }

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

        const token = extractWsToken(request.headers, url);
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
            return new Response("Unauthorized for this project", {
              status: 403,
            });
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

      const { request: bridgedRequest, releaseContext } =
        attachWorkerRequestContext(request, env, ctx);
      try {
        return await handler.fetch(bridgedRequest, env, ctx);
      } catch (err) {
        logger.error("Worker handler failed", {
          path: url.pathname,
          error: err?.message || String(err),
        });
        const headers = new Headers({ "Content-Type": "application/json" });
        const corsHeaders = resolveCorsHeaders(
          request.headers.get("Origin"),
          url.pathname,
        );
        if (corsHeaders) {
          for (const [k, v] of Object.entries(corsHeaders)) {
            headers.set(k, v);
          }
        }
        return new Response(
          JSON.stringify({
            success: false,
            message: "Upstream worker error",
          }),
          { status: 502, headers },
        );
      } finally {
        releaseContext();
      }
    });
  },
};
