import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createWorkerRateLimiter } from "../src/middlewares/rateLimiter.js";
import { runWithWorkerContext } from "../src/utils/workerContext.js";

const makeReqRes = (headers = {}, ip = "203.0.113.10") => {
  const resHeaders = {};
  return {
    req: { headers, ip },
    res: {
      setHeader(k, v) {
        resHeaders[k.toLowerCase()] = v;
      },
    },
    resHeaders,
  };
};

describe("Worker rateLimiter", () => {
  it("delegates to Cloudflare Rate Limiting binding when present", async () => {
    const calls = [];
    const limiter = createWorkerRateLimiter({
      bindingName: "AUTH_LIMITER",
      prefix: "auth",
      max: 2,
      windowMs: 60_000,
      message: "Too many auth requests",
    });

    const mockBinding = {
      limit: async ({ key }) => {
        calls.push(key);
        return { success: calls.length <= 1 };
      },
    };

    await runWithWorkerContext({ AUTH_LIMITER: mockBinding }, {}, async () => {
      const first = makeReqRes({ "cf-connecting-ip": "198.51.100.5" });
      let err1;
      await limiter(first.req, first.res, (e) => {
        err1 = e;
      });
      assert.equal(err1, undefined);

      const second = makeReqRes({
        "cf-connecting-ip": "198.51.100.5",
        "x-public-key": "attacker-rotated-key",
      });
      let err2;
      await limiter(second.req, second.res, (e) => {
        err2 = e;
      });
      assert.equal(err2?.statusCode, 429);
      assert.equal(second.resHeaders["retry-after"], "60");
      assert.deepEqual(calls, ["auth:ip:198.51.100.5", "auth:ip:198.51.100.5"]);
    });
  });

  it("enforces bounded in-isolate fallback when Cloudflare binding is missing", async () => {
    const limiter = createWorkerRateLimiter({
      bindingName: "UNBOUND_LIMITER",
      prefix: `fallback-${Date.now()}`,
      max: 2,
      windowMs: 60_000,
      message: "Rate limit exceeded",
    });

    for (let i = 0; i < 2; i++) {
      const { req, res } = makeReqRes({ "cf-connecting-ip": "198.51.100.9" });
      let err;
      await limiter(req, res, (e) => {
        err = e;
      });
      assert.equal(err, undefined);
    }

    const blocked = makeReqRes({ "cf-connecting-ip": "198.51.100.9" });
    let blockedErr;
    await limiter(blocked.req, blocked.res, (e) => {
      blockedErr = e;
    });
    assert.equal(blockedErr?.statusCode, 429);
    assert.ok(Number(blocked.resHeaders["retry-after"]) >= 1);
  });
});
