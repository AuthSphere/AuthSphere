import { AsyncLocalStorage } from "node:async_hooks";
import crypto from "node:crypto";

export const isCloudflareWorkerRuntime = () =>
  typeof caches !== "undefined" || typeof WebSocketPair !== "undefined";

const workerContextStorage = new AsyncLocalStorage();
const pendingWorkerRequests = new Map();
const INTERNAL_REQ_HEADER = "x-authsphere-worker-req";
const PENDING_TTL_MS = 30_000;
let internalReqSecret = null;

function getInternalReqSecret() {
  if (!internalReqSecret) {
    internalReqSecret = crypto.randomBytes(16).toString("hex");
  }
  return internalReqSecret;
}

export function runWithWorkerContext(env, ctx, fn) {
  return workerContextStorage.run(
    {
      env,
      ctx,
      dbConn: null,
      pendingTasks: new Set(),
    },
    fn,
  );
}

export function getWorkerContext() {
  return workerContextStorage.getStore() || null;
}

export function getWorkerEnv() {
  return workerContextStorage.getStore()?.env || null;
}

export function getWorkerCtx() {
  return workerContextStorage.getStore()?.ctx || null;
}

export function getWorkerDbConnection() {
  return workerContextStorage.getStore()?.dbConn || null;
}

export function setWorkerDbConnection(conn, targetStore = null) {
  const store = targetStore || workerContextStorage.getStore();
  if (store) {
    store.dbConn = conn;
  }
}

export async function waitForPendingWorkerTasks(targetStore = null) {
  const store = targetStore || workerContextStorage.getStore();
  if (!store?.pendingTasks?.size) return;
  while (store.pendingTasks.size > 0) {
    await Promise.allSettled([...store.pendingTasks]);
  }
}

/**
 * Registers per-request { env, ctx } for bridging across cloudflare:node's
 * httpServerHandler boundary, returning a cloned Request with an internal token.
 */
export function attachWorkerRequestContext(request, env, ctx) {
  const now = Date.now();
  for (const [id, entry] of pendingWorkerRequests) {
    if (now - entry.createdAt > PENDING_TTL_MS) {
      pendingWorkerRequests.delete(id);
    }
  }

  const token = `${getInternalReqSecret()}:${crypto.randomUUID()}`;
  pendingWorkerRequests.set(token, { env, ctx, createdAt: now });

  const headers = new Headers(request.headers);
  headers.set(INTERNAL_REQ_HEADER, token);
  return {
    request: new Request(request, { headers }),
    releaseContext: () => pendingWorkerRequests.delete(token),
  };
}

/**
 * Consumes the bridged { env, ctx } inside Express and binds it into
 * AsyncLocalStorage for the lifetime of the request handler chain.
 */
export function consumeWorkerRequestContext(req) {
  const rawHeader = req.headers?.[INTERNAL_REQ_HEADER];
  if (!rawHeader || typeof rawHeader !== "string") return null;
  if (!rawHeader.startsWith(`${getInternalReqSecret()}:`)) return null;

  const entry = pendingWorkerRequests.get(rawHeader);
  pendingWorkerRequests.delete(rawHeader);
  delete req.headers[INTERNAL_REQ_HEADER];
  return entry ? { env: entry.env, ctx: entry.ctx } : null;
}

/**
 * Ensures background promises (webhooks, telemetry, cleanup) are tracked by
 * ctx.waitUntil() on Cloudflare Workers so they aren't terminated early.
 * Pass `{ needsDb: false }` for outbound HTTP/network tasks that do not require
 * keeping the per-request MongoDB connection open after DB reads finish.
 */
export function runInBackground(promise, onError, { needsDb = true } = {}) {
  const store = workerContextStorage.getStore();
  let tracked;
  tracked = Promise.resolve(promise)
    .catch((err) => {
      if (typeof onError === "function") {
        onError(err);
      }
    })
    .finally(() => {
      if (needsDb) {
        store?.pendingTasks?.delete(tracked);
      }
    });

  if (needsDb) {
    store?.pendingTasks?.add(tracked);
  }

  const ctx = store?.ctx || null;
  if (ctx && typeof ctx.waitUntil === "function") {
    ctx.waitUntil(tracked);
  }
  return tracked;
}
