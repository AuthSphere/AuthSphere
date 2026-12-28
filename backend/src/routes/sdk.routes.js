import express from "express";
import {
  authorize,
  token,
  refresh,
  registerLocal,
  loginLocal,
  verifyOTP,
  resendVerification,
  userinfo,
  logout,
} from "../controllers/sdk.controller.js";

import { validate } from "../middlewares/validate.middleware.js";
import {
  sdkAuthorizeSchema,
  sdkTokenSchema,
  sdkRefreshSchema,
  sdkRegisterLocalSchema,
  sdkLoginLocalSchema,
  sdkVerifyOtpSchema,
  sdkResendVerificationSchema,
  sdkLogoutSchema,
} from "../validators/sdk.validators.js";
import { sdkCors } from "../middlewares/sdkCors.middleware.js";

const router = express.Router();

// Apply dynamic per-project CORS to every SDK route.
// This runs before any controller and handles pre-flight OPTIONS automatically.
router.use(sdkCors());

/**
 * ============================================================
 * SDK ROUTES
 * Base path: /sdk
 * ============================================================
 */

/**
 * Initiate OAuth flow (browser redirect)
 * GET /sdk/authorize
 */
router.get("/authorize", validate(sdkAuthorizeSchema), authorize);

/**
 * Exchange authorization code for tokens
 * POST /sdk/token
 */
router.post("/token", validate(sdkTokenSchema), token);

/**
 * Refresh access token using refresh token
 * POST /sdk/refresh
 */
router.post("/refresh", validate(sdkRefreshSchema), refresh);
router.post("/register", validate(sdkRegisterLocalSchema), registerLocal);
router.post("/login-local", validate(sdkLoginLocalSchema), loginLocal);
router.post("/verify-otp", validate(sdkVerifyOtpSchema), verifyOTP);
router.post(
  "/resend-verification",
  validate(sdkResendVerificationSchema),
  resendVerification,
);
router.get("/userinfo", userinfo);
router.post("/logout", validate(sdkLogoutSchema), logout);

export default router;
