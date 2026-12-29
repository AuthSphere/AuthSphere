import { describe, it } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { acquireDB } from "../src/database/connectDB.js";
import Developer from "../src/models/developer.model.js";
import Project from "../src/models/project.model.js";
import Session from "../src/models/session.model.js";
import {
  getWorkerDbConnection,
  runInBackground,
  runWithWorkerContext,
} from "../src/utils/workerContext.js";

const createMockConnection = (label, events, { failConnect = false } = {}) => {
  const models = {};
  const conn = {
    label,
    host: `${label}.mock.mongodb.net`,
    name: "test",
    readyState: failConnect ? 0 : 1,
    models,
    model(name, schema) {
      if (!models[name]) {
        // Lightweight per-connection model stub carrying schema & conn reference
        function MockModel(doc = {}) {
          Object.assign(this, doc);
          this.db = conn;
        }
        MockModel.modelName = name;
        MockModel.schema = schema;
        MockModel.db = conn;
        MockModel.findOne = async () => ({
          fromConnection: label,
          model: name,
        });
        models[name] = MockModel;
      }
      return models[name];
    },
    async asPromise() {
      events.push(`connect:${label}`);
      if (failConnect) {
        throw new Error(`connect failed on ${label}`);
      }
      return conn;
    },
    async destroy() {
      events.push(`destroy:${label}`);
      conn.readyState = 0;
    },
  };
  return conn;
};

describe("Cloudflare Worker per-request DB isolation", () => {
  it("isolates concurrent requests on separate connections without global lock or cross-request promises", async () => {
    const hadCaches = "caches" in globalThis;
    const origCaches = globalThis.caches;
    const origConnect = mongoose.connect;
    const origCreateConnection = mongoose.createConnection;

    const events = [];
    const createdOptions = [];
    let nextConnIdx = 0;
    const mockConns = [
      createMockConnection("reqA", events),
      createMockConnection("reqB", events),
    ];

    globalThis.caches = {};
    let globalConnectCalled = false;
    mongoose.connect = async () => {
      globalConnectCalled = true;
      throw new Error("global mongoose.connect should not run in Worker mode");
    };
    mongoose.createConnection = (_uri, opts) => {
      createdOptions.push(opts);
      return mockConns[nextConnIdx++];
    };

    let releaseGateA;
    const gateA = new Promise((resolve) => {
      releaseGateA = resolve;
    });
    let startedA;
    const reqAStarted = new Promise((resolve) => {
      startedA = resolve;
    });

    try {
      const reqAPromise = runWithWorkerContext(
        { MONGODB_URI: "mongodb://127.0.0.1:27017/test" },
        {},
        async () => {
          const release = await acquireDB();
          startedA();
          // Hold Request A open while Request B acquires, queries, and releases concurrently
          await gateA;
          const dev = await Developer.findOne({});
          const siblingRegistered = Boolean(
            getWorkerDbConnection().models.Session,
          );
          const sess = await Session.findOne({});
          const doc = new Project({ name: "ProjA" });
          await release();
          await release(); // idempotent second call
          return {
            dev,
            sess,
            sessModelName: Session.modelName,
            docDb: doc.db.label,
            siblingRegistered,
            afterRelease: getWorkerDbConnection(),
          };
        },
      );

      await reqAStarted;

      const reqBResult = await runWithWorkerContext(
        { MONGODB_URI: "mongodb://127.0.0.1:27017/test" },
        {},
        async () => {
          const release = await acquireDB();
          const dev = await Developer.findOne({});
          await release();
          return dev;
        },
      );

      releaseGateA();
      const reqAResult = await reqAPromise;

      assert.equal(globalConnectCalled, false);
      assert.equal(reqBResult.fromConnection, "reqB");
      assert.equal(reqAResult.dev.fromConnection, "reqA");
      assert.equal(reqAResult.sess.fromConnection, "reqA");
      assert.equal(reqAResult.sess.model, "Session");
      assert.equal(reqAResult.sessModelName, "Session");
      assert.equal(reqAResult.docDb, "reqA");
      assert.equal(reqAResult.siblingRegistered, true);
      assert.equal(reqAResult.afterRelease, null);

      assert.deepEqual(events, [
        "connect:reqA",
        "connect:reqB",
        "destroy:reqB",
        "destroy:reqA",
      ]);
      assert.equal(createdOptions[0].autoIndex, false);
      assert.equal(createdOptions[0].maxPoolSize, 1);
    } finally {
      mongoose.connect = origConnect;
      mongoose.createConnection = origCreateConnection;
      if (hadCaches) globalThis.caches = origCaches;
      else delete globalThis.caches;
    }
  });

  it("waits for request runInBackground tasks before closing connection and cleans up on connect failure", async () => {
    const hadCaches = "caches" in globalThis;
    const origCaches = globalThis.caches;
    const origCreateConnection = mongoose.createConnection;

    const events = [];
    const okConn = createMockConnection("bgReq", events);
    const badConn = createMockConnection("failReq", events, {
      failConnect: true,
    });
    let idx = 0;

    globalThis.caches = {};
    mongoose.createConnection = () => (idx++ === 0 ? okConn : badConn);

    try {
      const waitUntilPromises = [];
      await runWithWorkerContext(
        { MONGODB_URI: "mongodb://127.0.0.1:27017/test" },
        {
          waitUntil(p) {
            waitUntilPromises.push(p);
          },
        },
        async () => {
          const release = await acquireDB();
          runInBackground(
            (async () => {
              await new Promise((r) => setTimeout(r, 20));
              assert.equal(getWorkerDbConnection(), okConn);
              events.push("bg-db-write:bgReq");
            })(),
          );
          runInBackground(
            (async () => {
              await new Promise((r) => setTimeout(r, 60));
              events.push("bg-http-only:bgReq");
            })(),
            null,
            { needsDb: false },
          );
          await release();
        },
      );
      await Promise.all(waitUntilPromises);

      assert.deepEqual(events, [
        "connect:bgReq",
        "bg-db-write:bgReq",
        "destroy:bgReq",
        "bg-http-only:bgReq",
      ]);

      await assert.rejects(
        () =>
          runWithWorkerContext(
            { MONGODB_URI: "mongodb://127.0.0.1:27017/test" },
            {},
            async () => {
              await acquireDB();
            },
          ),
        /connect failed on failReq/,
      );

      assert.deepEqual(events, [
        "connect:bgReq",
        "bg-db-write:bgReq",
        "destroy:bgReq",
        "bg-http-only:bgReq",
        "connect:failReq",
        "destroy:failReq",
      ]);
    } finally {
      mongoose.createConnection = origCreateConnection;
      if (hadCaches) globalThis.caches = origCaches;
      else delete globalThis.caches;
    }
  });
});
