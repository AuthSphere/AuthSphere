/**
 * One-time, idempotent migration to SHA-256 hash legacy plaintext refresh tokens
 * and pending OTPs in MongoDB before rolling out hash-only token lookups.
 *
 * Usage:
 *   node scripts/migrate-hash-tokens.js --dry-run
 *   node scripts/migrate-hash-tokens.js
 */
import mongoose from "mongoose";
import { conf } from "../src/configs/env.js";
import Session from "../src/models/session.model.js";
import DeveloperSession from "../src/models/developerSession.model.js";
import Developer from "../src/models/developer.model.js";
import EndUser from "../src/models/endUsers.models.js";
import { hashToken } from "../src/utils/security.js";

const SHA256_HEX_RE = /^[a-f0-9]{64}$/;
const isDryRun = process.argv.includes("--dry-run");

async function migrateField(Model, field, label, extraSelect = "") {
  const filter = {
    [field]: { $type: "string", $ne: "" },
  };
  const cursor = Model.find(filter)
    .select(`_id ${field} ${extraSelect}`.trim())
    .lean()
    .cursor();

  let scanned = 0;
  let migrated = 0;
  let skipped = 0;

  for await (const doc of cursor) {
    scanned++;
    const raw = doc[field];
    if (!raw || SHA256_HEX_RE.test(raw)) {
      skipped++;
      continue;
    }

    if (isDryRun) {
      migrated++;
      continue;
    }

    const res = await Model.updateOne(
      { _id: doc._id, [field]: raw },
      { $set: { [field]: hashToken(raw) } },
    );
    if (res.modifiedCount > 0) {
      migrated++;
    } else {
      skipped++;
    }
  }

  console.log(
    `[${label}] scanned=${scanned} ${isDryRun ? "wouldMigrate" : "migrated"}=${migrated} skipped=${skipped}`,
  );
}

async function main() {
  if (!conf.mongodbUri) {
    console.error("MONGODB_URI is required to run this migration.");
    process.exit(1);
  }

  console.log(
    `Starting legacy token hash migration (${isDryRun ? "DRY RUN" : "LIVE"})...`,
  );

  await mongoose.connect(conf.mongodbUri);
  try {
    await migrateField(Session, "token", "Session.token");
    await migrateField(
      DeveloperSession,
      "refreshToken",
      "DeveloperSession.refreshToken",
    );
    await migrateField(Developer, "refreshToken", "Developer.refreshToken");
    await migrateField(EndUser, "verificationOTP", "EndUser.verificationOTP");
    console.log("Migration complete.");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
