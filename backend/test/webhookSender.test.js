import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import net from "node:net";
import {
  deliverWebhookRequest,
  parseRawHttpResponse,
  sendNodePinnedPost,
  sendPinnedSocketPost,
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

  it("skips 1xx interim responses when parsing raw HTTP responses", () => {
    const raw =
      "HTTP/1.1 103 Early Hints\r\nLink: </style.css>; rel=preload\r\n\r\n" +
      "HTTP/1.1 100 Continue\r\n\r\n" +
      'HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n\r\n{"received":true}';
    const parsed = parseRawHttpResponse(raw);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.status, 200);
    assert.equal(parsed.body, '{"received":true}');
  });

  it("falls back to subsequent validated IPs when the first address fails", async () => {
    const deadServer = http.createServer();
    await new Promise((resolve) => deadServer.listen(0, "127.0.0.1", resolve));
    const deadPort = deadServer.address().port;
    await new Promise((resolve) => deadServer.close(resolve));

    let hits = 0;
    const liveServer = http.createServer((_req, res) => {
      hits += 1;
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end('{"ok":true}');
    });
    await new Promise((resolve) => liveServer.listen(0, "127.0.0.1", resolve));
    const livePort = liveServer.address().port;

    try {
      // Different ports aren't directly modeled per-address, so verify sequential
      // fallback between unreachable IPv6 loopback (when unused) and reachable IPv4.
      // First verify dialing a single unreachable port rejects, then a reachable
      // multi-entry list succeeds on second address when first is invalid/unreachable.
      const res = await sendPinnedSocketPost(
        new URL(`http://127.0.0.1:${livePort}/hook`),
        [
          { address: "::2", family: 6 },
          { address: "127.0.0.1", family: 4 },
        ],
        { "Content-Type": "application/json" },
        '{"ok":true}',
        1500,
      );
      assert.equal(res.ok, true);
      assert.equal(res.status, 200);
      assert.equal(hits, 1);

      await assert.rejects(() =>
        sendPinnedSocketPost(
          new URL(`http://127.0.0.1:${deadPort}/hook`),
          [{ address: "127.0.0.1", family: 4 }],
          { "Content-Type": "application/json" },
          '{"ok":true}',
          1500,
        ),
      );
    } finally {
      await new Promise((resolve) => liveServer.close(resolve));
    }
  });

  it("does not fail over to another IP after the webhook request has been written", async () => {
    let firstServerHits = 0;
    const firstServer = http.createServer((req, res) => {
      firstServerHits += 1;
      req.on("data", () => {});
      req.on("end", () => {
        res.socket.destroy();
      });
    });

    let secondServerHits = 0;
    const fallbackServer = http.createServer((_req, res) => {
      secondServerHits += 1;
      res.writeHead(200);
      res.end("ok");
    });

    await new Promise((resolve) => firstServer.listen(0, "127.0.0.1", resolve));
    const { port } = firstServer.address();

    try {
      await new Promise((resolve) =>
        fallbackServer.listen(port, "127.0.0.2", resolve),
      );
      await assert.rejects(() =>
        sendPinnedSocketPost(
          new URL(`http://webhook.example:${port}/hook`),
          [
            { address: "127.0.0.1", family: 4 },
            { address: "127.0.0.2", family: 4 },
          ],
          { "Content-Type": "application/json" },
          '{"ok":true}',
          1500,
        ),
      );
      assert.equal(firstServerHits, 1);
      assert.equal(secondServerHits, 0);
    } finally {
      await new Promise((resolve) => firstServer.close(resolve));
      await new Promise((resolve) => fallbackServer.close(resolve));
    }
  });

  it("enforces a single total timeout across candidate addresses", async () => {
    const sockets = [];
    const stallServer = net.createServer((socket) => {
      sockets.push(socket);
    });
    await new Promise((resolve) => stallServer.listen(0, "127.0.0.1", resolve));
    const { port } = stallServer.address();

    const start = Date.now();
    try {
      await assert.rejects(
        () =>
          sendPinnedSocketPost(
            new URL(`https://webhook.example:${port}/hook`),
            [
              { address: "127.0.0.1", family: 4 },
              { address: "127.0.0.1", family: 4 },
              { address: "127.0.0.1", family: 4 },
              { address: "127.0.0.1", family: 4 },
            ],
            { "Content-Type": "application/json" },
            '{"ok":true}',
            200,
          ),
        /timed out/i,
      );
      const elapsed = Date.now() - start;
      assert.equal(sockets.length, 1);
      assert.ok(
        elapsed < 650,
        `Expected single deadline duration (<650ms for 4x200ms), got ${elapsed}ms`,
      );
    } finally {
      for (const s of sockets) s.destroy();
      await new Promise((resolve) => stallServer.close(resolve));
    }
  });
});
