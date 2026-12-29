import mongoose from "mongoose";
import { conf } from "../configs/env.js";
import logger from "../utils/logger.js";
import {
  getWorkerContext,
  isCloudflareWorkerRuntime,
  setWorkerDbConnection,
  waitForPendingWorkerTasks,
} from "../utils/workerContext.js";

const COMMON_MONGOOSE_OPTIONS = {
  serverSelectionTimeoutMS: 5000,
  connectTimeoutMS: 5000,
  socketTimeoutMS: 10000,
};
const TASK_DRAIN_TIMEOUT_MS = 5_000;

/**
 * Connect to MongoDB Atlas using the global Mongoose instance (Node.js / Docker).
 */
const connectDB = async (options = {}) => {
  if (!conf.mongodbUri || conf.mongodbUri === "undefined") {
    throw new Error("MONGODB_URI is not configured");
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    return;
  }

  try {
    logger.info("Connecting to MongoDB Atlas...");
    const conn = await mongoose.connect(conf.mongodbUri, {
      ...COMMON_MONGOOSE_OPTIONS,
      ...options,
    });

    logger.info(`MongoDB connected to host: ${conn.connection.host}`);
    logger.info(`Database: ${conn.connection.name}`);
  } catch (error) {
    logger.error("MongoDB connection failed", { error: error.message });
    throw error;
  }
};

/**
 * Acquire a database connection isolated to the current request context.
 * On Cloudflare Workers, opens a per-request Mongoose Connection stored in
 * AsyncLocalStorage (zero cross-request promises or shared TCP sockets).
 * On Node.js/Docker, reuses the global Mongoose connection pool.
 */
export const acquireDB = async () => {
  if (!isCloudflareWorkerRuntime()) {
    await connectDB();
    return async () => {};
  }

  if (!conf.mongodbUri || conf.mongodbUri === "undefined") {
    throw new Error("MONGODB_URI is not configured");
  }

  const workerStore = getWorkerContext();
  if (workerStore?.dbConn && workerStore.dbConn.readyState === 1) {
    return async () => {};
  }

  logger.info("Connecting to MongoDB Atlas...");
  const conn = mongoose.createConnection(conf.mongodbUri, {
    ...COMMON_MONGOOSE_OPTIONS,
    maxPoolSize: 1,
    minPoolSize: 0,
    maxIdleTimeMS: 5000,
    bufferCommands: false,
    autoIndex: false,
  });

  try {
    await conn.asPromise();
  } catch (error) {
    logger.error("MongoDB connection failed", { error: error.message });
    await conn.destroy().catch(() => {});
    throw error;
  }

  setWorkerDbConnection(conn, workerStore);

  logger.info(`MongoDB connected to host: ${conn.host}`);
  logger.info(`Database: ${conn.name}`);

  let released = false;
  return async () => {
    if (released) return;
    released = true;
    let drainTimer;
    try {
      await Promise.race([
        waitForPendingWorkerTasks(workerStore),
        new Promise((resolve) => {
          drainTimer = setTimeout(resolve, TASK_DRAIN_TIMEOUT_MS);
        }),
      ]);
    } catch (err) {
      logger.warn("Pending background task wait failed", {
        error: err?.message || String(err),
      });
    } finally {
      if (drainTimer) clearTimeout(drainTimer);
    }
    if (workerStore?.dbConn === conn) {
      setWorkerDbConnection(null, workerStore);
    }
    try {
      await conn.destroy();
    } catch (err) {
      logger.warn("MongoDB disconnect failed", { error: err.message });
    }
  };
};

export const closeDB = async () => {
  await mongoose.disconnect();
  logger.info("MongoDB connection closed");
};

export default connectDB;
