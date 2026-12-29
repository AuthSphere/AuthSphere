import { describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import app from "../src/app.js";
import { runWithWorkerContext } from "../src/utils/workerContext.js";

describe("app CORS & DB pre-route safety", () => {
  it("preserves Access-Control-Allow-Origin on 503 when acquireDB fails and on fast OPTIONS preflight", async () => {
    const prevCors = process.env.CORS_ORIGIN;
    const prevFrontend = process.env.FRONTEND_URL;
    const prevMongoUri = process.env.MONGODB_URI;
    const origConnect = mongoose.connect;

    process.env.CORS_ORIGIN = "https://authsphere.pages.dev";
    process.env.FRONTEND_URL = "https://authsphere.pages.dev";
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/test";
    let connectCalls = 0;
    mongoose.connect = async () => {
      connectCalls += 1;
      throw new Error("Simulated Atlas outage");
    };

    const server = http.createServer((req, res) => {
      runWithWorkerContext(
        {
          NODE_ENV: "production",
          CORS_ORIGIN: "https://authsphere.pages.dev",
          FRONTEND_URL: "https://authsphere.pages.dev",
          MONGODB_URI: "mongodb://127.0.0.1:27017/test",
        },
        {},
        () => app(req, res),
      );
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    try {
      const preflightRes = await fetch(
        `http://127.0.0.1:${port}/api/v1/developers/me`,
        {
          method: "OPTIONS",
          headers: {
            Origin: "https://authsphere.pages.dev",
            "Access-Control-Request-Method": "GET",
          },
        },
      );
      assert.equal(preflightRes.status, 204);
      assert.equal(
        preflightRes.headers.get("access-control-allow-origin"),
        "https://authsphere.pages.dev",
      );
      assert.equal(
        preflightRes.headers.get("access-control-allow-credentials"),
        "true",
      );
      assert.equal(connectCalls, 0);

      const errRes = await fetch(
        `http://127.0.0.1:${port}/api/v1/developers/me`,
        {
          headers: { Origin: "https://authsphere.pages.dev" },
        },
      );
      assert.equal(connectCalls, 1);
      assert.equal(errRes.status, 503);
      assert.equal(
        errRes.headers.get("access-control-allow-origin"),
        "https://authsphere.pages.dev",
      );
      assert.equal(
        errRes.headers.get("access-control-allow-credentials"),
        "true",
      );
    } finally {
      mongoose.connect = origConnect;
      if (prevCors === undefined) delete process.env.CORS_ORIGIN;
      else process.env.CORS_ORIGIN = prevCors;
      if (prevFrontend === undefined) delete process.env.FRONTEND_URL;
      else process.env.FRONTEND_URL = prevFrontend;
      if (prevMongoUri === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = prevMongoUri;
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
