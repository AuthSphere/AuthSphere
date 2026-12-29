/**
 * Provisions MongoDB schema indexes explicitly (needed when Cloudflare Worker
 * requests run with `autoIndex: false`).
 *
 * Usage:
 *   npm run db:sync-indexes
 */
import "../src/configs/env.js";
import connectDB, { closeDB } from "../src/database/connectDB.js";
import AuditLog from "../src/models/auditLog.model.js";
import Developer from "../src/models/developer.model.js";
import DeveloperSession from "../src/models/developerSession.model.js";
import EndUser from "../src/models/endUsers.models.js";
import EphemeralState from "../src/models/ephemeralState.model.js";
import Notification from "../src/models/notification.model.js";
import OAuthState from "../src/models/oauthState.model.js";
import Project from "../src/models/project.model.js";
import Session from "../src/models/session.model.js";

const MODELS = [
  AuditLog,
  Developer,
  DeveloperSession,
  EndUser,
  EphemeralState,
  Notification,
  OAuthState,
  Project,
  Session,
];

async function main() {
  await connectDB({ socketTimeoutMS: 0 });
  try {
    for (const Model of MODELS) {
      await Model.createIndexes();
      console.log(`Indexes ensured for ${Model.modelName}`);
    }
  } finally {
    await closeDB();
  }
}

main().catch((err) => {
  console.error("Index provisioning failed:", err?.message || err);
  process.exit(1);
});
