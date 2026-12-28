import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  emitEvent,
  encodeWsFrame,
  extractWsToken,
  isAllowedWsOrigin,
} from "../src/services/core/socket.service.js";
import { runWithWorkerContext } from "../src/utils/workerContext.js";

describe("socket.service", () => {
  it("encodes valid RFC 6455 text frames", () => {
    const frame = encodeWsFrame(0x1, "hello");
    assert.equal(frame[0], 0x81);
    assert.equal(frame[1], 5);
    assert.equal(frame.subarray(2).toString("utf8"), "hello");
  });

  it("extracts WebSocket tokens from query, Authorization header, or cookies", () => {
    const fromQuery = extractWsToken(
      new Headers(),
      new URL("https://api.example.com/ws?token=Bearer%20tok123"),
    );
    assert.equal(fromQuery, "tok123");

    const fromHeader = extractWsToken(
      new Headers({ Authorization: "Bearer hdr456" }),
      new URL("https://api.example.com/ws"),
    );
    assert.equal(fromHeader, "hdr456");

    const fromCookie = extractWsToken(
      new Headers({ Cookie: "foo=bar; accessToken=cookie789" }),
      new URL("https://api.example.com/ws"),
    );
    assert.equal(fromCookie, "cookie789");
  });

  it("checks WebSocket origins against conf allowlist", () => {
    runWithWorkerContext(
      {
        NODE_ENV: "production",
        FRONTEND_URL: "https://app.example.com",
        CORS_ORIGIN: "https://admin.example.com",
      },
      {},
      () => {
        assert.equal(isAllowedWsOrigin("https://app.example.com"), true);
        assert.equal(isAllowedWsOrigin("https://admin.example.com"), true);
        assert.equal(isAllowedWsOrigin("https://evil.example.com"), false);
      },
    );
  });

  it("broadcasts via WEBSOCKET_DO binding and registers waitUntil", async () => {
    const fetches = [];
    const waited = [];
    const env = {
      WEBSOCKET_DO: {
        idFromName: (id) => `do:${id}`,
        get: (id) => ({
          fetch: async (url, init) => {
            fetches.push({ id, url, body: JSON.parse(init.body) });
            return new Response(JSON.stringify({ success: true, sent: 1 }));
          },
        }),
      },
    };
    const ctx = {
      waitUntil: (p) => waited.push(p),
    };

    await runWithWorkerContext(env, ctx, async () => {
      await emitEvent("507f1f77bcf86cd799439011", "AUTH_REQUEST", {
        provider: "google",
      });
    });

    assert.equal(waited.length, 1);
    assert.equal(fetches.length, 1);
    assert.equal(fetches[0].id, "do:507f1f77bcf86cd799439011");
    assert.equal(fetches[0].body.event, "AUTH_REQUEST");
    assert.equal(fetches[0].body.data.provider, "google");
  });
});
