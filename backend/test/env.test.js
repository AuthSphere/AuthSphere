import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { conf, validateEnv } from "../src/configs/env.js";
import { runWithWorkerContext } from "../src/utils/workerContext.js";

describe("env configuration & Worker context", () => {
  it("reads secrets from AsyncLocalStorage Worker env instead of process.env", () => {
    const prevSecret = process.env.ACCESS_TOKEN_SECRET;
    process.env.ACCESS_TOKEN_SECRET = "node_secret_123";

    try {
      assert.equal(conf.accessTokenSecret, "node_secret_123");

      runWithWorkerContext(
        {
          ACCESS_TOKEN_SECRET: '"worker_secret_456"',
          GOOGLE_CLIENT_ID: "google-worker-id",
          NODE_ENV: "production",
        },
        {},
        () => {
          assert.equal(conf.accessTokenSecret, "worker_secret_456");
          assert.equal(conf.GOOGLE_CLIENT_ID, "google-worker-id");
          assert.equal(conf.isProduction, true);
        },
      );

      assert.equal(conf.accessTokenSecret, "node_secret_123");
    } finally {
      if (prevSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
      else process.env.ACCESS_TOKEN_SECRET = prevSecret;
    }
  });

  it("throws from validateEnv when required secrets are missing and throwOnError is enabled", () => {
    const saved = {
      MONGODB_URI: process.env.MONGODB_URI,
      ACCESS_TOKEN_SECRET: process.env.ACCESS_TOKEN_SECRET,
      REFRESH_TOKEN_SECRET: process.env.REFRESH_TOKEN_SECRET,
    };

    delete process.env.MONGODB_URI;
    delete process.env.ACCESS_TOKEN_SECRET;
    delete process.env.REFRESH_TOKEN_SECRET;

    try {
      assert.throws(
        () => validateEnv({ throwOnError: true }),
        /Missing required environment variables: MONGODB_URI, ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET/,
      );

      runWithWorkerContext(
        {
          MONGODB_URI: "mongodb://localhost:27017/test",
          ACCESS_TOKEN_SECRET: "a".repeat(32),
          REFRESH_TOKEN_SECRET: "b".repeat(32),
        },
        {},
        () => {
          assert.doesNotThrow(() => validateEnv({ throwOnError: true }));
        },
      );
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});
