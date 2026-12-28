import { describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import {
  logout,
  userinfo,
  verifyOTP,
} from "../src/controllers/sdk.controller.js";
import sdkService from "../src/services/auth/sdk.service.js";
import { sdkResendVerificationSchema } from "../src/validators/sdk.validators.js";
import Project from "../src/models/project.model.js";
import EndUser from "../src/models/endUsers.models.js";
import Session from "../src/models/session.model.js";
import { getSdkAccessTokenSecret, hashToken } from "../src/utils/security.js";
import { runWithWorkerContext } from "../src/utils/workerContext.js";

const createMockRes = () => {
  const out = { statusCode: 0, body: null };
  const res = {
    status(code) {
      out.statusCode = code;
      return this;
    },
    json(payload) {
      out.body = payload;
      return this;
    },
  };
  return { res, out };
};

describe("sdk controller, service & validators", () => {
  it("throws 400 AppError from validateAuthorizeRequest instead of 500", async () => {
    await assert.rejects(
      () =>
        sdkService.validateAuthorizeRequest({
          public_key: "pk_test",
          project_id: "507f1f77bcf86cd799439011",
          redirect_uri: "http://localhost:5173/callback",
          provider: "local",
          response_type: "token",
          code_challenge_method: "S256",
        }),
      (err) => err.statusCode === 400 && err.isOperational === true,
    );

    const origFindOne = Project.findOne;
    Project.findOne = async () => null;
    try {
      await assert.rejects(
        () =>
          sdkService.validateAuthorizeRequest({
            public_key: "pk_missing",
            project_id: "507f1f77bcf86cd799439011",
            redirect_uri: "http://localhost:5173/callback",
            provider: "local",
            response_type: "code",
            code_challenge_method: "S256",
          }),
        (err) => err.statusCode === 400 && err.isOperational === true,
      );
    } finally {
      Project.findOne = origFindOne;
    }
  });

  it("allows sdkResendVerificationSchema without sdk_request", () => {
    const parsed = sdkResendVerificationSchema.safeParse({
      body: {
        email: "Test@Example.com",
        public_key: "pk_123",
      },
    });
    assert.equal(parsed.success, true);
    assert.equal(parsed.data.body.email, "test@example.com");
  });

  it("returns 200 JSON from verifyOTP when sdk_request is omitted", async () => {
    const origVerifyOtp = sdkService.verifyOTP;
    sdkService.verifyOTP = async () => ({
      user: { _id: "u1", email: "user@example.com", provider: "local" },
      project: { _id: "p1" },
    });

    const { res, out } = createMockRes();
    try {
      await verifyOTP(
        {
          body: {
            email: "user@example.com",
            otp: "123456",
            public_key: "pk_123",
          },
        },
        res,
      );
      assert.equal(out.statusCode, 200);
      assert.equal(out.body.success, true);
    } finally {
      sdkService.verifyOTP = origVerifyOtp;
    }
  });

  it("validates SDK Bearer JWT on GET /sdk/userinfo and rejects missing/non-sdk tokens", async () => {
    let capturedErr = null;
    const { res: r1 } = createMockRes();
    await userinfo({ headers: {}, query: {} }, r1, (err) => {
      capturedErr = err;
    });
    assert.equal(capturedErr?.statusCode, 401);

    const origProjectFindOne = Project.findOne;
    const origEndUserFindOne = EndUser.findOne;
    const callUserinfo = (req) =>
      new Promise((resolve, reject) => {
        let statusCode = 0;
        const res = {
          status(code) {
            statusCode = code;
            return this;
          },
          json(body) {
            resolve({ statusCode, body });
            return this;
          },
        };
        userinfo(req, res, (err) => reject(err));
      });

    try {
      await runWithWorkerContext(
        {
          ACCESS_TOKEN_SECRET: "worker-access-secret-123456",
          SDK_ACCESS_TOKEN_SECRET: "worker-sdk-secret-123456",
        },
        {},
        async () => {
          const nonSdkJwt = jwt.sign(
            { sub: "507f1f77bcf86cd799439011", typ: "developer" },
            getSdkAccessTokenSecret(),
          );
          await assert.rejects(
            () =>
              callUserinfo({
                headers: { authorization: `Bearer ${nonSdkJwt}` },
                query: {},
              }),
            (err) => err?.statusCode === 401,
          );

          const sdkJwt = jwt.sign(
            {
              sub: "507f1f77bcf86cd799439012",
              projectId: "507f1f77bcf86cd799439011",
              email: "alice@example.com",
              username: "alice",
              typ: "sdk",
            },
            getSdkAccessTokenSecret(),
            { expiresIn: 900 },
          );

          Project.findOne = () => ({
            select: () => ({ lean: async () => null }),
          });
          await assert.rejects(
            () =>
              callUserinfo({
                headers: { authorization: `Bearer ${sdkJwt}` },
                query: {},
              }),
            (err) => err?.statusCode === 404,
          );

          Project.findOne = () => ({
            select: () => ({
              lean: async () => ({
                _id: "507f1f77bcf86cd799439011",
                publicKey: "pk_test",
              }),
            }),
          });
          EndUser.findOne = () => ({
            lean: async () => ({
              _id: "507f1f77bcf86cd799439012",
              projectId: "507f1f77bcf86cd799439011",
              email: "alice@example.com",
              username: "alice",
              picture: "",
              provider: "local",
              isVerified: true,
              isBlocked: false,
            }),
          });

          const out = await callUserinfo({
            headers: { authorization: `Bearer ${sdkJwt}` },
            query: {},
          });
          assert.equal(out.statusCode, 200);
          assert.equal(out.body.data.email, "alice@example.com");
          assert.equal(out.body.data.isVerified, true);

          Project.findOne = () => ({
            select: () => ({
              lean: async () => ({
                _id: "507f1f77bcf86cd799439011",
                publicKey: "pk_test",
                allowedOrigins: ["http://localhost:5173"],
              }),
            }),
          });
          await assert.rejects(
            () =>
              callUserinfo({
                headers: {
                  authorization: `Bearer ${sdkJwt}`,
                  origin: "https://evil.example",
                },
                query: {},
              }),
            (err) => err?.statusCode === 403,
          );
        },
      );
    } finally {
      Project.findOne = origProjectFindOne;
      EndUser.findOne = origEndUserFindOne;
    }
  });

  it("revokes hashed refresh token family on POST /sdk/logout and enforces allowedOrigins", async () => {
    const origUpdateOne = Session.updateOne;
    const origUpdateMany = Session.updateMany;
    const origFindOneSession = Session.findOne;
    const origFindOneProject = Project.findOne;
    const singleCalls = [];
    const familyCalls = [];
    Session.updateOne = async (filter, update) => {
      singleCalls.push({ filter, update });
      return { acknowledged: true, modifiedCount: 1 };
    };
    Session.updateMany = async (filter, update) => {
      familyCalls.push({ filter, update });
      return { acknowledged: true, modifiedCount: 2 };
    };

    const callLogout = (req) =>
      new Promise((resolve, reject) => {
        let statusCode = 0;
        const res = {
          status(code) {
            statusCode = code;
            return this;
          },
          json(body) {
            resolve({ statusCode, body });
            return this;
          },
        };
        logout(req, res, (err) => reject(err));
      });

    try {
      Session.findOne = () => ({
        select: () => ({
          lean: async () => ({
            projectId: "507f1f77bcf86cd799439011",
            familyId: "fam-123",
          }),
        }),
      });
      const out = await callLogout({
        headers: {},
        body: { refreshToken: "raw-refresh-token" },
      });
      assert.equal(out.statusCode, 200);
      assert.equal(out.body.success, true);
      assert.equal(familyCalls.length, 1);
      assert.deepEqual(familyCalls[0].filter, { familyId: "fam-123" });
      assert.equal(familyCalls[0].update.$set.isValid, false);
      assert.ok(familyCalls[0].update.$set.revokedAt instanceof Date);

      Session.findOne = () => ({
        select: () => ({
          lean: async () => null,
        }),
      });
      const outLegacy = await callLogout({
        headers: {},
        body: { refreshToken: "legacy-refresh-token" },
      });
      assert.equal(outLegacy.statusCode, 200);
      assert.equal(singleCalls.length, 1);
      assert.equal(
        singleCalls[0].filter.token,
        hashToken("legacy-refresh-token"),
      );

      Session.findOne = () => ({
        select: () => ({
          lean: async () => ({
            projectId: "507f1f77bcf86cd799439011",
            familyId: "fam-123",
          }),
        }),
      });
      Project.findOne = () => ({
        select: () => ({
          lean: async () => ({ allowedOrigins: ["http://localhost:5173"] }),
        }),
      });
      await assert.rejects(
        () =>
          callLogout({
            headers: { origin: "https://evil.example" },
            body: { refreshToken: "raw-refresh-token" },
          }),
        (err) => err?.statusCode === 403,
      );
      assert.equal(familyCalls.length, 1);
    } finally {
      Session.updateOne = origUpdateOne;
      Session.updateMany = origUpdateMany;
      Session.findOne = origFindOneSession;
      Project.findOne = origFindOneProject;
    }
  });

  it("propagates Session.updateMany database errors during Bearer logout", async () => {
    const origUpdateMany = Session.updateMany;
    Session.updateMany = async () => {
      throw new Error("mongo write failed");
    };

    try {
      await runWithWorkerContext(
        {
          ACCESS_TOKEN_SECRET: "worker-access-secret-123456",
          SDK_ACCESS_TOKEN_SECRET: "worker-sdk-secret-123456",
        },
        {},
        async () => {
          const sdkJwt = jwt.sign(
            {
              sub: "507f1f77bcf86cd799439012",
              projectId: "507f1f77bcf86cd799439011",
              typ: "sdk",
            },
            getSdkAccessTokenSecret(),
            { expiresIn: 900 },
          );
          const { res } = createMockRes();
          const forwardedErr = await new Promise((resolve) => {
            logout(
              {
                headers: { authorization: `Bearer ${sdkJwt}` },
                body: {},
              },
              res,
              (err) => resolve(err),
            );
          });
          assert.match(forwardedErr?.message || "", /mongo write failed/);
        },
      );
    } finally {
      Session.updateMany = origUpdateMany;
    }
  });
});
