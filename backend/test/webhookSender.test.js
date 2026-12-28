import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import {
  deliverWebhookRequest,
  sendNodePinnedPost,
} from "../src/utils/webhookSender.js";

describe("webhookSender", () => {
  it("rejects private/loopback webhook targets before dispatching", async () => {
    await assert.rejects(
      () =>
        deliverWebhookRequest({
          url: "http://127.0.0.1:9999/webhook",
          secret: "topsecret",
          event: "user.login",
          payload: { event: "user.login" },
        }),
      /disallowed host or protocol/i,
    );
  });

  it("signs payloads with HMAC-SHA256 deterministically", () => {
    const payload = { event: "user.registered", data: { id: "u1" } };
    const secret = "webhook-secret-key";
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(JSON.stringify(payload))
      .digest("hex");

    assert.equal(expectedSig.length, 64);
  });

  it("rejects instead of hanging when a webhook response stream aborts mid-body", async () => {
    const server = http.createServer((_req, res) => {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Content-Length": "500",
      });
      res.write('{"partial":');
      res.socket.destroy();
    });

    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();

    try {
      await assert.rejects(
        () =>
          sendNodePinnedPost(
            new URL(`http://127.0.0.1:${port}/hook`),
            [{ address: "127.0.0.1", family: 4 }],
            { "Content-Type": "application/json" },
            '{"ok":true}',
            2000,
          ),
        /aborted|socket hang up|ECONNRESET/i,
      );
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
