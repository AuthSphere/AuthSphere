import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { conf } from "../../configs/env.js";
import Project from "../../models/project.model.js";
import logger from "../../utils/logger.js";
import { buildAllowedOrigins } from "../../utils/security.js";

let io;

function extractToken(socket) {
  const authToken = socket.handshake.auth?.token;
  if (authToken && typeof authToken === "string") {
    return authToken.startsWith("Bearer ") ? authToken.slice(7) : authToken;
  }

  const rawHeader = socket.handshake.headers?.authorization;
  if (rawHeader && rawHeader.startsWith("Bearer ")) {
    return rawHeader.slice(7);
  }

  const rawCookie = socket.handshake.headers?.cookie;
  if (rawCookie) {
    const parsed = parseCookies(rawCookie);
    if (parsed.accessToken) return parsed.accessToken;
  }

  return null;
}

function parseCookies(header) {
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
}

export const initSocket = (server) => {
  const allowedOrigins = buildAllowedOrigins();

  io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const isLocalDevOrigin =
          process.env.NODE_ENV !== "production" &&
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
        if (allowedOrigins.includes(origin) || isLocalDevOrigin) {
          return callback(null, true);
        }
        return callback(new Error("Not allowed by CORS"));
      },
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = extractToken(socket);
      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(token, conf.accessTokenSecret);
      const projectId = socket.handshake.query?.projectId;

      if (!projectId || typeof projectId !== "string") {
        return next(new Error("Valid projectId is required"));
      }

      if (!/^[a-f\d]{24}$/i.test(projectId)) {
        return next(new Error("Invalid projectId format"));
      }

      const project = await Project.findOne({
        _id: projectId,
        developer: decoded._id,
      })
        .select("_id")
        .lean();

      if (!project) {
        return next(new Error("Unauthorized for this project"));
      }

      socket.developerId = String(decoded._id);
      socket.projectId = String(project._id);
      return next();
    } catch (err) {
      logger.warn("Socket authentication failed", { error: err.message });
      return next(new Error("Authentication failed"));
    }
  });

  io.on("connection", (socket) => {
    if (socket.projectId) {
      socket.join(socket.projectId);
      logger.info(`Socket connected & joined project: ${socket.projectId}`);
    }

    socket.on("disconnect", () => {
      logger.info("Socket disconnected");
    });
  });

  return io;
};

export const emitEvent = (projectId, event, data) => {
  if (io && projectId) {
    io.to(String(projectId)).emit(event, {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }
};

export const getIO = () => io;
