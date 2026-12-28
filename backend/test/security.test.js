import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  getAuthCookieOptions,
  getSdkAccessTokenSecret,
  hashToken,
  isObviouslyUnsafeWebhookUrl,
  isPrivateOrReservedIp,
  safeEqual,
  sanitizeEmailHtml,
} from "../src/utils/security.js";
import { runWithWorkerContext } from "../src/utils/workerContext.js";

describe("security helpers", () => {
  it("resolves SDK_ACCESS_TOKEN_SECRET from Worker env and falls back to domain-separated HMAC", () => {
    const prevAccess = process.env.ACCESS_TOKEN_SECRET;
    const prevSdk = process.env.SDK_ACCESS_TOKEN_SECRET;
    process.env.ACCESS_TOKEN_SECRET = "base-access-secret";
    delete process.env.SDK_ACCESS_TOKEN_SECRET;

    try {
      const derived = getSdkAccessTokenSecret();
      const expected = crypto
        .createHmac("sha256", "base-access-secret")
        .update("authsphere:sdk-access-token:v1")
        .digest("hex");
      assert.equal(derived, expected);

      runWithWorkerContext(
        {
          ACCESS_TOKEN_SECRET: "worker-access-secret",
          SDK_ACCESS_TOKEN_SECRET: "explicit-worker-sdk-secret",
        },
        {},
        () => {
          assert.equal(getSdkAccessTokenSecret(), "explicit-worker-sdk-secret");
        },
      );
    } finally {
      if (prevAccess === undefined) delete process.env.ACCESS_TOKEN_SECRET;
      else process.env.ACCESS_TOKEN_SECRET = prevAccess;
      if (prevSdk === undefined) delete process.env.SDK_ACCESS_TOKEN_SECRET;
      else process.env.SDK_ACCESS_TOKEN_SECRET = prevSdk;
    }
  });

  it("computes secure cross-site cookie options in production and lax locally", () => {
    runWithWorkerContext(
      { NODE_ENV: "production", BASE_URL: "https://api.example.com" },
      {},
      () => {
        const prodOpts = getAuthCookieOptions(60_000, {
          headers: { host: "api.example.com", "x-forwarded-proto": "https" },
        });
        assert.deepEqual(prodOpts, {
          httpOnly: true,
          secure: true,
          sameSite: "none",
          maxAge: 60_000,
        });

        const localWranglerOpts = getAuthCookieOptions(60_000, {
          headers: { host: "localhost:8787" },
          secure: false,
        });
        // Even in worker production mode, local http://localhost testing keeps lax
        // unless BASE_URL itself is https
        assert.equal(localWranglerOpts.httpOnly, true);
      },
    );

    runWithWorkerContext(
      { NODE_ENV: "development", BASE_URL: "http://localhost:8000" },
      {},
      () => {
        const devOpts = getAuthCookieOptions(60_000, {
          headers: { host: "localhost:8000" },
        });
        assert.deepEqual(devOpts, {
          httpOnly: true,
          secure: false,
          sameSite: "lax",
          maxAge: 60_000,
        });
      },
    );
  });

  it("blocks localhost, private, metadata, and non-HTTP webhook URLs", () => {
    assert.equal(
      isObviouslyUnsafeWebhookUrl("http://localhost:8000/hook"),
      true,
    );
    assert.equal(isObviouslyUnsafeWebhookUrl("http://127.0.0.1/hook"), true);
    assert.equal(
      isObviouslyUnsafeWebhookUrl("http://169.254.169.254/latest/meta-data"),
      true,
    );
    assert.equal(isObviouslyUnsafeWebhookUrl("ftp://example.com/hook"), true);
    assert.equal(
      isObviouslyUnsafeWebhookUrl("https://hooks.example.com/cb"),
      false,
    );
    assert.equal(isPrivateOrReservedIp("::ffff:127.0.0.1"), true);
    assert.equal(isPrivateOrReservedIp("8.8.8.8"), false);
  });

  it("sanitizes dangerous HTML tags and javascript: links in email body", () => {
    const dirty =
      '<p>Hello</p><script>alert(1)</script><a href="javascript:alert(2)" onclick="x()">Click</a><a href="https://example.com">Safe</a>';
    const clean = sanitizeEmailHtml(dirty);
    assert.equal(clean.includes("<script"), false);
    assert.equal(clean.includes("javascript:"), false);
    assert.equal(clean.includes('href="https://example.com/"'), true);
  });

  it("hashes and performs constant-time equality safely", () => {
    const h = hashToken("secret");
    assert.equal(h.length, 64);
    assert.equal(safeEqual(h, h), true);
    assert.equal(safeEqual(h, "short"), false);
  });
});
