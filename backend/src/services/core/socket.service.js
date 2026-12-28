import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { conf } from "../../configs/env.js";
import Project from "../../models/project.model.js";
import logger from "../../utils/logger.js";
import { buildAllowedOrigins } from "../../utils/security.js";
import {
  getWorkerEnv,
  isCloudflareWorkerRuntime,
  runInBackground,
} from "../../utils/workerContext.js";

const WS_MAGIC_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_FRAME_BYTES = 64 * 1024;
const nodeRooms = new Map(); // Map<string, Set<net.Socket>>

export const parseCookieHeader = (header) => {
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

export const extractWsToken = (requestOrHeaders, url) => {
  const queryToken = url.searchParams.get("token");
  if (queryToken) {
    return queryToken.startsWith("Bearer ") ? queryToken.slice(7) : queryToken;
  }

  const getHeader = (name) =>
    typeof requestOrHeaders?.get === "function"
      ? requestOrHeaders.get(name)
      : requestOrHeaders?.[name.toLowerCase()];

  const authHeader = getHeader("Authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  const cookies = parseCookieHeader(getHeader("Cookie"));
  return cookies.accessToken || null;
};

export const isAllowedWsOrigin = (origin) => {
  if (!origin) return true;
  const allowedOrigins = buildAllowedOrigins();
  const isLocalDevOrigin =
    !conf.isProduction &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  return allowedOrigins.includes(origin) || isLocalDevOrigin;
};

export const encodeWsFrame = (opcode, data = Buffer.alloc(0)) => {
  const payload = Buffer.isBuffer(data)
    ? data
    : Buffer.from(String(data), "utf8");
  const len = payload.length;
  let header;

  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len <= 0xffff) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, payload]);
};

const rejectUpgrade = (socket, statusCode, message) => {
  const statusText =
    statusCode === 400
      ? "Bad Request"
      : statusCode === 401
        ? "Unauthorized"
        : statusCode === 403
          ? "Forbidden"
          : "Upgrade Required";
  if (!socket.destroyed) {
    socket.write(
      `HTTP/1.1 ${statusCode} ${statusText}\r\nConnection: close\r\nContent-Type: text/plain\r\nContent-Length: ${Buffer.byteLength(message)}\r\n\r\n${message}`,
    );
    socket.destroy();
  }
};

const attachNodeWsFrameHandlers = (socket, roomKey) => {
  let buffer = Buffer.alloc(0);

  const cleanup = () => {
    const room = nodeRooms.get(roomKey);
    if (room) {
      room.delete(socket);
      if (room.size === 0) nodeRooms.delete(roomKey);
    }
  };

  socket.on("close", cleanup);
  socket.on("error", cleanup);

  socket.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    if (buffer.length > MAX_FRAME_BYTES) {
      socket.destroy();
      return;
    }

    while (buffer.length >= 2) {
      const byte1 = buffer[0];
      const byte2 = buffer[1];
      const opcode = byte1 & 0x0f;
      const masked = (byte2 & 0x80) !== 0;
      let payloadLen = byte2 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < 4) return;
        payloadLen = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buffer.length < 10) return;
        const bigLen = buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_FRAME_BYTES)) {
          socket.destroy();
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      const totalLen = offset + maskLen + payloadLen;
      if (buffer.length < totalLen) return;

      const maskKey = masked ? buffer.subarray(offset, offset + 4) : null;
      const rawPayload = buffer.subarray(offset + maskLen, totalLen);
      buffer = buffer.subarray(totalLen);

      let payload = rawPayload;
      if (masked && maskKey) {
        payload = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          payload[i] = rawPayload[i] ^ maskKey[i % 4];
        }
      }

      if (opcode === 0x8) {
        // Close frame
        try {
          socket.write(encodeWsFrame(0x8, payload.subarray(0, 2)));
        } catch {
          // ignore
        }
        socket.end();
        cleanup();
        return;
      }

      if (opcode === 0x9) {
        // Ping -> Pong
        try {
          socket.write(encodeWsFrame(0xa, payload));
        } catch {
          // ignore
        }
      }
    }
  });
};

export const initSocket = (httpServer) => {
  if (isCloudflareWorkerRuntime() || !httpServer) {
    logger.info(
      "Socket initialization skipped (using Cloudflare Durable Objects)",
    );
    return null;
  }

  httpServer.on("upgrade", async (req, socket) => {
    const onPreHandshakeError = (err) => {
      logger.warn("WebSocket socket error before handshake", {
        error: err.message,
      });
      if (!socket.destroyed) socket.destroy();
    };
    socket.on("error", onPreHandshakeError);

    try {
      const host = req.headers.host || "localhost";
      const url = new URL(req.url || "/", `http://${host}`);

      if (url.pathname !== "/ws") {
        return rejectUpgrade(socket, 400, "Unsupported WebSocket path");
      }

      const origin = req.headers.origin;
      if (!isAllowedWsOrigin(origin)) {
        return rejectUpgrade(socket, 403, "Origin not allowed");
      }

      const projectId = url.searchParams.get("projectId");
      if (!projectId) {
        return rejectUpgrade(socket, 400, "Missing projectId");
      }
      if (!/^[a-f\d]{24}$/i.test(projectId)) {
        return rejectUpgrade(socket, 400, "Invalid projectId format");
      }

      const wsKey = req.headers["sec-websocket-key"];
      if (!wsKey || typeof wsKey !== "string") {
        return rejectUpgrade(socket, 400, "Missing Sec-WebSocket-Key");
      }

      const token = extractWsToken(req.headers, url);
      if (!token) {
        return rejectUpgrade(socket, 401, "Authentication required");
      }

      let decoded;
      try {
        decoded = jwt.verify(token, conf.accessTokenSecret);
      } catch {
        return rejectUpgrade(socket, 401, "Invalid or expired token");
      }

      const project = await Project.findOne({
        _id: projectId,
        developer: decoded._id,
      })
        .select("_id")
        .lean();

      if (socket.destroyed) {
        return;
      }

      if (!project) {
        return rejectUpgrade(socket, 403, "Unauthorized for this project");
      }

      const acceptKey = crypto
        .createHash("sha1")
        .update(`${wsKey}${WS_MAGIC_GUID}`)
        .digest("base64");

      socket.write(
        "HTTP/1.1 101 Switching Protocols\r\n" +
          "Upgrade: websocket\r\n" +
          "Connection: Upgrade\r\n" +
          `Sec-WebSocket-Accept: ${acceptKey}\r\n\r\n`,
      );

      socket.removeListener("error", onPreHandshakeError);
      const roomKey = String(projectId);
      if (!nodeRooms.has(roomKey)) {
        nodeRooms.set(roomKey, new Set());
      }
      nodeRooms.get(roomKey).add(socket);
      attachNodeWsFrameHandlers(socket, roomKey);
      logger.info(`Node WebSocket connected for project ${roomKey}`);
    } catch (err) {
      logger.error("Node WebSocket upgrade error", { error: err.message });
      rejectUpgrade(socket, 401, "WebSocket handshake failed");
    }
  });

  logger.info("Native /ws WebSocket server initialized for Node.js");
  return nodeRooms;
};

/**
 * Broadcast an event to all WebSocket clients connected to a project.
 * Uses Cloudflare Durable Objects on Workers or in-process /ws rooms on Node.js.
 */
export const emitEvent = (arg1, arg2, arg3, arg4) => {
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
    env = getWorkerEnv();
    projectId = arg1;
    event = arg2;
    data = arg3;
  }

  if (!projectId) {
    logger.warn(`emitEvent skipped: missing projectId for event ${event}`);
    return Promise.resolve();
  }

  const payload = {
    event,
    data: {
      ...data,
      timestamp: new Date().toISOString(),
    },
  };

  if (env?.WEBSOCKET_DO) {
    const work = (async () => {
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
    })();

    return runInBackground(work, (err) => {
      logger.error("Failed to broadcast via DO:", {
        error: err.message,
        stack: err.stack,
      });
    });
  }

  // Node.js / Docker fallback: broadcast to local /ws sockets
  const room = nodeRooms.get(String(projectId));
  if (room && room.size > 0) {
    const frame = encodeWsFrame(0x1, JSON.stringify(payload));
    for (const sock of room) {
      try {
        if (!sock.destroyed) {
          sock.write(frame);
        }
      } catch {
        room.delete(sock);
      }
    }
  }

  return Promise.resolve();
};

export const getIO = () => (isCloudflareWorkerRuntime() ? null : nodeRooms);
