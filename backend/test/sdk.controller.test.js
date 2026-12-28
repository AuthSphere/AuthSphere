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

    const origEndUserFindOne = EndUser.findOne;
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
          let err2 = null;
          const { res: r2 } = createMockRes();
          await userinfo(
            { headers: { authorization: `Bearer ${nonSdkJwt}` }, query: {} },
            r2,
            (err) => {
              err2 = err;
            },
          );
          assert.equal(err2?.statusCode, 401);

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
          const { res: r3, out: o3 } = createMockRes();
          await userinfo(
            { headers: { authorization: `Bearer ${sdkJwt}` }, query: {} },
            r3,
            (err) => {
              throw err;
            },
          );
          assert.equal(o3.statusCode, 200);
          assert.equal(o3.body.data.email, "alice@example.com");
          assert.equal(o3.body.data.isVerified, true);
        },
      );
    } finally {
      EndUser.findOne = origEndUserFindOne;
    }
  });

  it("revokes hashed refresh token session on POST /sdk/logout", async () => {
    const origUpdateOne = Session.updateOne;
    const calls = [];
    Session.updateOne = async (filter, update) => {
      calls.push({ filter, update });
      return { acknowledged: true, modifiedCount: 1 };
    };

    const { res, out } = createMockRes();
    try {
      await logout(
        {
          headers: {},
          body: { refreshToken: "raw-refresh-token" },
        },
        res,
        (err) => {
          throw err;
        },
      );
      assert.equal(out.statusCode, 200);
      assert.equal(out.body.success, true);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].filter.token, hashToken("raw-refresh-token"));
      assert.deepEqual(calls[0].update, { $set: { isValid: false } });
    } finally {
      Session.updateOne = origUpdateOne;
    }
  });
});
