import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getConfiguredProviders } from "../src/controllers/project.controller.js";
import { runWithWorkerContext } from "../src/utils/workerContext.js";

describe("project.controller getConfiguredProviders", () => {
  it("reads OAuth provider credentials from Worker env via conf instead of process.env", async () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    const prevGhId = process.env.GITHUB_CLIENT_ID;
    const prevGhSecret = process.env.GITHUB_CLIENT_SECRET;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;

    let responseStatus = 0;
    let responseBody = null;
    const req = {};
    const res = {
      status(code) {
        responseStatus = code;
        return this;
      },
      json(body) {
        responseBody = body;
        return this;
      },
    };

    try {
      await runWithWorkerContext(
        {
          GOOGLE_CLIENT_ID: "worker-google-id",
          GOOGLE_CLIENT_SECRET: "worker-google-secret",
          GITHUB_CLIENT_ID: "worker-github-id",
        },
        {},
        () => getConfiguredProviders(req, res),
      );

      assert.equal(responseStatus, 200);
      assert.equal(responseBody.success, true);
      assert.equal(responseBody.data.local.isConfigured, true);
      assert.equal(responseBody.data.google.isConfigured, true);
      assert.equal(responseBody.data.github.isConfigured, false);
    } finally {
      if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = prevId;
      if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
      else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
      if (prevGhId === undefined) delete process.env.GITHUB_CLIENT_ID;
      else process.env.GITHUB_CLIENT_ID = prevGhId;
      if (prevGhSecret === undefined) delete process.env.GITHUB_CLIENT_SECRET;
      else process.env.GITHUB_CLIENT_SECRET = prevGhSecret;
    }
  });
});
