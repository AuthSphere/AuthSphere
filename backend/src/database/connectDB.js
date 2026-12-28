import mongoose from "mongoose";
import { conf } from "../configs/env.js";
import logger from "../utils/logger.js";
import { isCloudflareWorkerRuntime } from "../utils/workerContext.js";

const isCloudflareWorker = isCloudflareWorkerRuntime();

// Per-isolate async lock so concurrent requests on Cloudflare Workers never
// share the global Mongoose TCP socket across request I/O contexts.
let workerLockTail = Promise.resolve();
const LOCK_ACQUIRE_TIMEOUT_MS = 15_000;
const DISCONNECT_TIMEOUT_MS = 2_500;

/**
 * Connect to MongoDB Atlas.
 */
const connectDB = async () => {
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
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 10000,
      ...(isCloudflareWorker
        ? {
            maxPoolSize: 1,
            minPoolSize: 0,
            maxIdleTimeMS: 5000,
            bufferCommands: false,
          }
        : {}),
    });

    logger.info(`MongoDB connected to host: ${conn.connection.host}`);
    logger.info(`Database: ${conn.connection.name}`);
  } catch (error) {
    logger.error("MongoDB connection failed", { error: error.message });
    throw error;
  }
};

/**
 * Acquire exclusive access to the Mongoose connection for this request.
 * Returns an idempotent async release function that disconnects and unlocks.
 */
export const acquireDB = async () => {
  if (!isCloudflareWorker) {
    await connectDB();
    return async () => {};
  }

  const prev = workerLockTail;
  let unlock;
  workerLockTail = new Promise((resolve) => {
    unlock = resolve;
  });

  try {
    let timer;
    await Promise.race([
      prev,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Timed out waiting for MongoDB lock")),
          LOCK_ACQUIRE_TIMEOUT_MS,
        );
      }),
    ]).finally(() => {
      if (timer) clearTimeout(timer);
    });
  } catch (err) {
    prev.catch(() => {}).finally(unlock);
    throw err;
  }

  let released = false;
  const release = async () => {
    if (released) return;
    released = true;
    try {
      if (mongoose.connection.readyState !== 0) {
        let disconnectTimer;
        await Promise.race([
          mongoose.disconnect(),
          new Promise((resolve) => {
            disconnectTimer = setTimeout(resolve, DISCONNECT_TIMEOUT_MS);
          }),
        ]).finally(() => {
          if (disconnectTimer) clearTimeout(disconnectTimer);
        });
      }
    } catch (err) {
      logger.warn("MongoDB disconnect failed", { error: err.message });
    } finally {
      unlock();
    }
  };

  try {
    // Ensure a fresh socket bound to the current request context
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect().catch(() => {});
    }
    await connectDB();
    return release;
  } catch (err) {
    await release();
    throw err;
  }
};

export const closeDB = async () => {
  await mongoose.disconnect();
  logger.info("MongoDB connection closed");
};

export default connectDB;
