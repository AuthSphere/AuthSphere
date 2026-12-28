import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildVerificationEmailContent,
  sendVerificationOTP,
} from "../src/services/auth/email.service.js";
import { runWithWorkerContext } from "../src/utils/workerContext.js";

describe("email service", () => {
  it("builds sanitized HTML and plain-text verification email content", () => {
    const payload = buildVerificationEmailContent(
      "482910",
      "Acme <App>",
      {
        primaryColor: "not-a-color",
        customBody: '<p>Welcome</p><script>alert("xss")</script>',
      },
      { ip: "203.0.113.1", userAgent: "TestBrowser", requestId: "req_1" },
    );

    assert.equal(payload.html.includes("<script>"), false);
    assert.equal(payload.html.includes("Acme &lt;App&gt;"), true);
    assert.equal(payload.html.includes("#4f46e5"), true);
    assert.equal(payload.text.includes("482910"), true);
  });

  it("uses Cloudflare EMAIL binding when bound in Worker env", async () => {
    const sentMessages = [];
    const mockEmailBinding = {
      send: async (msg) => {
        sentMessages.push(msg);
        return { messageId: "cf-msg-1" };
      },
    };

    const result = await runWithWorkerContext(
      { EMAIL: mockEmailBinding, EMAIL_FROM: "auth@example.com" },
      {},
      () => sendVerificationOTP("user@example.com", "123456", "TestProject"),
    );

    assert.equal(result.provider, "cloudflare-email");
    assert.equal(result.messageId, "cf-msg-1");
    assert.equal(sentMessages.length, 1);
    assert.equal(sentMessages[0].to, "user@example.com");
    assert.equal(sentMessages[0].from.email, "auth@example.com");
    assert.ok(sentMessages[0].text.includes("123456"));
  });

  it("uses Resend HTTP API when RESEND_API_KEY is configured", async () => {
    const originalFetch = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ id: "resend_123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    try {
      const result = await runWithWorkerContext(
        { RESEND_API_KEY: "re_test_key", EMAIL_FROM: "noreply@example.com" },
        {},
        () => sendVerificationOTP("user@example.com", "654321", "TestProject"),
      );

      assert.equal(result.provider, "resend");
      assert.equal(result.messageId, "resend_123");
      assert.equal(calls[0].url, "https://api.resend.com/emails");
      const body = JSON.parse(calls[0].init.body);
      assert.deepEqual(body.to, ["user@example.com"]);
      assert.ok(body.text.includes("654321"));
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
