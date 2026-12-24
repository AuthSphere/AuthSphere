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

async function migrateField(Model, field, label, extraSet = {}) {
  const filter = {
    [field]: { $type: "string", $ne: "" },
  };
  const cursor = Model.find(filter).select(`_id ${field}`).lean().cursor();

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
      { $set: { [field]: hashToken(raw), ...extraSet } },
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

async function migrateDeveloperSessions() {
  // Build lookup of each developer's current refreshToken (raw or already hashed)
  // BEFORE hashing Developer.refreshToken so superseded sessions stay revoked.
  const devTokens = new Map();
  const devCursor = Developer.find({
    refreshToken: { $type: "string", $ne: "" },
  })
    .select("_id refreshToken")
    .lean()
    .cursor();

  for await (const dev of devCursor) {
    const token = dev.refreshToken;
    const isHashed = SHA256_HEX_RE.test(token);
    devTokens.set(String(dev._id), {
      raw: isHashed ? null : token,
      hash: isHashed ? token : hashToken(token),
    });
  }

  const cursor = DeveloperSession.find({
    refreshToken: { $type: "string", $ne: "" },
  })
    .select("_id developer refreshToken isValid")
    .lean()
    .cursor();

  let scanned = 0;
  let migratedActive = 0;
  let revokedSuperseded = 0;
  let skipped = 0;

  for await (const session of cursor) {
    scanned++;
    const raw = session.refreshToken;
    if (!raw || SHA256_HEX_RE.test(raw)) {
      skipped++;
      continue;
    }

    const devInfo = devTokens.get(String(session.developer));
    const matchesCurrent = Boolean(
      devInfo &&
      ((devInfo.raw && devInfo.raw === raw) || devInfo.hash === hashToken(raw)),
    );

    const updateSet = {
      refreshToken: hashToken(raw),
      ...(matchesCurrent ? {} : { isValid: false }),
    };

    if (isDryRun) {
      if (matchesCurrent) migratedActive++;
      else revokedSuperseded++;
      continue;
    }

    const res = await DeveloperSession.updateOne(
      { _id: session._id, refreshToken: raw },
      { $set: updateSet },
    );
    if (res.modifiedCount > 0) {
      if (matchesCurrent) migratedActive++;
      else revokedSuperseded++;
    } else {
      skipped++;
    }
  }

  console.log(
    `[DeveloperSession.refreshToken] scanned=${scanned} ${isDryRun ? "wouldKeepActive" : "keptActive"}=${migratedActive} ${isDryRun ? "wouldRevokeSuperseded" : "revokedSuperseded"}=${revokedSuperseded} skipped=${skipped}`,
  );
}

async function migrateEndUserOtps() {
  const cursor = EndUser.find({
    verificationOTP: { $type: "string", $ne: "" },
  })
    .select("_id verificationOTP verificationOTPAttempts")
    .lean()
    .cursor();

  let scanned = 0;
  let migrated = 0;
  let backfilledAttempts = 0;
  let skipped = 0;

  for await (const user of cursor) {
    scanned++;
    const raw = user.verificationOTP;
    const needsHash = raw && !SHA256_HEX_RE.test(raw);
    const needsAttempts =
      user.verificationOTPAttempts === undefined ||
      user.verificationOTPAttempts === null;

    if (!needsHash && !needsAttempts) {
      skipped++;
      continue;
    }

    if (isDryRun) {
      if (needsHash) migrated++;
      if (needsAttempts) backfilledAttempts++;
      continue;
    }

    const updateSet = {};
    if (needsHash) updateSet.verificationOTP = hashToken(raw);
    if (needsAttempts) updateSet.verificationOTPAttempts = 0;

    const filter = { _id: user._id };
    if (needsHash) filter.verificationOTP = raw;

    const res = await EndUser.updateOne(filter, { $set: updateSet });
    if (res.modifiedCount > 0) {
      if (needsHash) migrated++;
      if (needsAttempts) backfilledAttempts++;
    } else {
      skipped++;
    }
  }

  console.log(
    `[EndUser.verificationOTP] scanned=${scanned} ${isDryRun ? "wouldMigrate" : "migrated"}=${migrated} ${isDryRun ? "wouldBackfillAttempts" : "backfilledAttempts"}=${backfilledAttempts} skipped=${skipped}`,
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
    // Migrate DeveloperSession BEFORE Developer so we can compare against raw Developer.refreshToken
    await migrateDeveloperSessions();
    await migrateField(Developer, "refreshToken", "Developer.refreshToken");
    await migrateEndUserOtps();
    console.log("Migration complete.");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
