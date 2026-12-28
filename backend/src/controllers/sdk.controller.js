import jwt from "jsonwebtoken";
import sdkService from "../services/auth/sdk.service.js";
import { conf } from "../configs/env.js";
import { emitEvent } from "../services/core/socket.service.js";
import { triggerWebhook } from "../utils/webhookSender.js";
import { logEvent } from "../utils/auditLogger.js";
import Session from "../models/session.model.js";
import EndUser from "../models/endUsers.models.js";
import Project from "../models/project.model.js";
import logger from "../utils/logger.js";
import { successResponse } from "../utils/response.js";
import { catchAsync, AppError } from "../utils/AppError.js";
import { getSdkAccessTokenSecret, hashToken } from "../utils/security.js";

import { renderProviderNotEnabled } from "../utils/errorPages.js";

export const authRequests = sdkService.authRequests;
export const authCodes = sdkService.authCodes;

// ---------------------------
// SDK AUTHORIZE ROUTE
// ---------------------------
export const authorize = catchAsync(async (req, res, next) => {
  let project;
  try {
    project = await sdkService.validateAuthorizeRequest(req.query);
  } catch (error) {
    if (error.isProviderNotEnabled) {
      return res
        .status(403)
        .send(renderProviderNotEnabled(error.provider, error.projectName));
    }
    return next(error);
  }

  const requestId = await sdkService.createAuthRequest(req.query, project._id);

  logger.info(`SDK Auth request created: ${requestId}`);

  emitEvent(project._id, "AUTH_REQUEST", {
    requestId,
    provider: req.query.provider,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
  });

  if (req.headers.accept === "application/json" || req.query.json === "true") {
    return successResponse(res, "Auth request created", { requestId });
  }

  if (req.query.provider.toLowerCase() === "local") {
    return res.redirect(`${conf.frontendUrl}/login?sdk_request=${requestId}`);
  }

  return res.redirect(
    `/auth/${req.query.provider.toLowerCase()}?sdk=true&sdk_request=${requestId}`,
  );
});

// ---------------------------
// SDK CALLBACK
// ---------------------------
export const handleSDKCallback = async (
  req,
  res,
  endUser,
  provider,
  manualSdkRequestId,
) => {
  try {
    const sdk_request = manualSdkRequestId || req.query.sdk_request;
    if (!sdk_request) return null;

    const authRequest = await sdkService.getAuthRequest(sdk_request);
    if (!authRequest) {
      return res.status(400).send("Invalid or expired request");
    }

    const { project } = await sdkService
      .getProjectAndUser(authRequest.projectId, endUser.email)
      .catch((err) => {
        logger.error("Project fetch error:", { error: err });
        return { project: null };
      });

    const reqInfo = { ip: req.ip, userAgent: req.headers["user-agent"] };
    const verificationRequired = await sdkService.handleEmailVerification(
      endUser,
      project,
      sdk_request,
      reqInfo,
    );

    if (verificationRequired) {
      const redirectUrl = new URL(authRequest.redirectUri);
      redirectUrl.searchParams.set("error", "email_not_verified");
      redirectUrl.searchParams.set("email", endUser.email);
      redirectUrl.searchParams.set("sdk_request", sdk_request);

      if (req.xhr || req.headers.accept?.includes("application/json")) {
        return res.json({ success: false, redirect: redirectUrl.toString() });
      }
      return res.redirect(redirectUrl.toString());
    }

    const code = await sdkService.issueAuthCode(authRequest, endUser);
    await sdkService.deleteAuthRequest(sdk_request);

    emitEvent(authRequest.projectId, "AUTH_CODE_ISSUED", {
      email: endUser.email,
      provider: endUser.provider || "local",
    });

    const redirectUrl = new URL(authRequest.redirectUri);
    redirectUrl.searchParams.set("code", code);
    redirectUrl.searchParams.set("state", authRequest.state);

    if (
      req.xhr ||
      req.headers.accept?.includes("application/json") ||
      req.body?.sdk_request
    ) {
      return res.json({ success: true, redirect: redirectUrl.toString() });
    }
    return res.redirect(redirectUrl.toString());
  } catch (err) {
    logger.error("SDK callback error:", { error: err });
    return res.status(500).send("Authentication failed");
  }
};

// ---------------------------
// TOKEN EXCHANGE
// ---------------------------
export const token = catchAsync(async (req, res) => {
  const { code, client_id, public_key, code_verifier } = req.body;
  const clientId = client_id || public_key;

  logger.info("Token Endpoint Params:", {
    code: code ? "Present" : "Missing",
    clientId,
    hasVerifier: !!code_verifier,
  });

  if (!code) {
    throw new AppError("Missing code", 400);
  }

  // Atomically claim the code AFTER checking it exists so a code can only be exchanged once
  const authData = await sdkService.getAuthCode(code);
  if (!authData) {
    throw new AppError("Invalid or expired code", 400);
  }

  await sdkService.verifyPKCE(authData, code_verifier);

  if (clientId && clientId !== authData.publicKey) {
    throw new AppError("invalid_client", 400);
  }

  const { project } = await sdkService
    .getProjectAndUser(authData.projectId, authData.endUser.email)
    .catch(() => ({ project: null }));

  if (!project) throw new AppError("invalid_client", 400);

  // CORS Check
  const origin = req.headers.origin;
  if (
    project.allowedOrigins?.length > 0 &&
    (!origin || !project.allowedOrigins.includes(origin))
  ) {
    throw new AppError("CORS: Origin not allowed", 403);
  }

  const consumed = await sdkService.consumeAuthCode(code);
  if (!consumed) {
    throw new AppError("Invalid or expired code", 400);
  }

  const reqInfo = { ip: req.ip, userAgent: req.headers["user-agent"] };
  const result = await sdkService.createSession(
    authData.endUser,
    project,
    reqInfo,
  );

  triggerWebhook(project._id, "user.login", {
    userId: authData.endUser._id,
    email: authData.endUser.email,
    username: authData.endUser.username,
    provider: authData.endUser.provider || "local",
    ip: req.ip,
    timestamp: new Date().toISOString(),
  });

  emitEvent(project._id, "TOKEN_EXCHANGED", {
    email: authData.endUser.email,
    userId: authData.endUser._id,
    ip: req.ip,
  });

  return successResponse(res, "Token exchanged successfully", {
    ...result,
    user: {
      id: authData.endUser._id,
      email: authData.endUser.email,
      username: authData.endUser.username,
      picture: authData.endUser.picture || "",
      provider: authData.endUser.provider || "local",
    },
  });
});

// ---------------------------
// REFRESH TOKEN
// ---------------------------
export const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken)
      return res.status(400).json({
        error: "invalid_request",
        error_description: "Missing refresh token",
      });

    const hashedToken = hashToken(refreshToken);
    const session = await Session.findOne({
      token: hashedToken,
      isValid: true,
      expiresAt: { $gt: new Date() },
    }).populate("endUserId");
    if (!session || !session.endUserId) {
      return res.status(400).json({
        error: "invalid_grant",
        error_description: "Invalid or expired token",
      });
    }

    const { project } = await sdkService
      .getProjectAndUser(session.projectId, session.endUserId.email)
      .catch(() => ({ project: null }));

    if (!project) return res.status(400).json({ error: "invalid_client" });

    // Validate Origin BEFORE rotating/invalidating the session
    const origin = req.headers.origin;
    if (
      project.allowedOrigins?.length > 0 &&
      (!origin || !project.allowedOrigins.includes(origin))
    ) {
      return res.status(403).json({
        error: "access_denied",
        error_description: "CORS: Origin not allowed",
      });
    }

    // Atomically claim the session (and ensure a familyId for rotated session revocation)
    const sessionFamilyId = session.familyId || session._id.toString();
    const claimed = await Session.findOneAndUpdate(
      {
        _id: session._id,
        isValid: true,
        expiresAt: { $gt: new Date() },
      },
      { $set: { isValid: false, familyId: sessionFamilyId } },
      { new: true },
    );
    if (!claimed) {
      return res.status(400).json({
        error: "invalid_grant",
        error_description: "Invalid or expired token",
      });
    }

    let result;
    try {
      result = await sdkService.createSession(
        session.endUserId,
        project,
        {
          ip: req.ip,
          userAgent: req.headers["user-agent"],
        },
        sessionFamilyId,
      );
    } catch (createErr) {
      // Restore the old session so a transient DB error doesn't log the user out
      await Session.updateOne(
        { _id: session._id, revokedAt: { $exists: false } },
        { $set: { isValid: true } },
      ).catch(() => {});
      throw createErr;
    }

    const claimedRevoked = await Session.exists({
      $or: [{ _id: session._id }, { familyId: sessionFamilyId }],
      revokedAt: { $exists: true },
    });
    if (claimedRevoked) {
      await Session.deleteOne({
        token: hashToken(result.refreshToken),
      }).catch(() => {});
      return res.status(400).json({
        error: "invalid_grant",
        error_description: "Session was revoked during refresh",
      });
    }

    emitEvent(session.projectId, "TOKEN_REFRESHED", {
      email: session.endUserId.email,
      userId: session.endUserId._id,
    });

    await logEvent({
      projectId: session.projectId,
      action: "TOKEN_REFRESHED",
      description: `Session tokens refreshed for user (${session.endUserId.email}).`,
      category: "security",
      actor: {
        type: "user",
        id: session.endUserId._id.toString(),
        name: session.endUserId.email,
      },
      metadata: {
        ip: req.ip,
        userAgent: req.headers["user-agent"],
        resourceId: session._id,
      },
    });

    return res.json({ success: true, ...result });
  } catch (err) {
    logger.error("Token Refresh Error:", { error: err });
    return res.status(500).json({ error: "server_error" });
  }
};

// ---------------------------
// LOCAL AUTH (Email/Password)
// ---------------------------
export const registerLocal = async (req, res) => {
  try {
    const {
      email,
      password,
      username,
      public_key,
      publicKey,
      projectId,
      sdk_request,
    } = req.body;
    const actualPublicKey = public_key || publicKey;

    if (!email || !password || !username || !actualPublicKey || !projectId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    const reqInfo = { ip: req.ip, userAgent: req.headers["user-agent"] };
    await sdkService.registerLocal(
      { email, password, username, actualPublicKey, projectId, sdk_request },
      reqInfo,
    );

    return res.status(201).json({
      success: true,
      message:
        "Registration successful. Please enter the OTP sent to your email.",
      requireEmailVerification: true,
    });
  } catch (err) {
    return res
      .status(err.statusCode || (err.message.includes("exists") ? 409 : 500))
      .json({ success: false, message: err.message });
  }
};

export const loginLocal = async (req, res) => {
  try {
    const { email, password, public_key, publicKey, projectId, sdk_request } =
      req.body;
    const actualPublicKey = public_key || publicKey;

    if (!email || !password || !actualPublicKey || !projectId || !sdk_request) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    const { user, project } = await sdkService.loginLocal({
      email,
      password,
      actualPublicKey,
      projectId,
    });

    const reqInfo = { ip: req.ip, userAgent: req.headers["user-agent"] };
    const verificationRequired = await sdkService.handleEmailVerification(
      user,
      project,
      sdk_request,
      reqInfo,
    );

    if (verificationRequired) {
      return res.status(403).json({
        success: false,
        message: "Email not verified. A new code has been sent.",
        error_code: "EMAIL_NOT_VERIFIED",
        sdk_request,
      });
    }

    return await handleSDKCallback(req, res, user, "local", sdk_request);
  } catch (err) {
    return res
      .status(
        err.statusCode || (err.message.includes("credentials") ? 401 : 500),
      )
      .json({ success: false, message: err.message });
  }
};

export const verifyOTP = async (req, res) => {
  try {
    const { email, otp, public_key, publicKey, sdk_request } = req.body;
    const actualPublicKey = public_key || publicKey;

    const { user } = await sdkService.verifyOTP(email, otp, actualPublicKey);
    if (!sdk_request) {
      return successResponse(
        res,
        "Email verified successfully. Please sign in.",
      );
    }
    return await handleSDKCallback(req, res, user, user.provider, sdk_request);
  } catch (err) {
    const isClientErr =
      err.message.includes("expired") ||
      err.message.includes("Invalid") ||
      err.message.includes("Too many");
    return res
      .status(err.statusCode || (isClientErr ? 400 : 500))
      .json({ success: false, message: err.message });
  }
};

export const resendVerification = async (req, res) => {
  try {
    const { email, public_key, publicKey, sdk_request } = req.body;
    const actualPublicKey = public_key || publicKey;

    if (!email || !actualPublicKey) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    const reqInfo = { ip: req.ip, userAgent: req.headers["user-agent"] };
    await sdkService.resendOTP(email, actualPublicKey, sdk_request, reqInfo);

    return res.json({
      success: true,
      message: "Verification code resent successfully",
    });
  } catch (err) {
    return res
      .status(err.statusCode || 500)
      .json({ success: false, message: err.message });
  }
};

const assertProjectCorsOrigin = (req, res, project) => {
  const origin = req.headers?.origin;
  if (!origin || !project) return;
  const allowed = (project.allowedOrigins || [])
    .map((o) => o.trim())
    .filter(Boolean);
  if (allowed.length > 0 && !allowed.includes(origin)) {
    res.removeHeader?.("Access-Control-Allow-Origin");
    res.removeHeader?.("Access-Control-Allow-Credentials");
    res.setHeader?.("Vary", "Origin");
    throw new AppError(
      `Origin "${origin}" is not allowed for this project.`,
      403,
    );
  }
  if (allowed.includes(origin)) {
    res.setHeader?.("Access-Control-Allow-Origin", origin);
    res.setHeader?.("Access-Control-Allow-Credentials", "true");
    res.setHeader?.("Vary", "Origin");
  }
};

// ---------------------------
// SDK USERINFO (Authenticated via SDK Bearer JWT)
// ---------------------------
export const userinfo = catchAsync(async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError("Access token required", 401);
  }

  const bearerToken = authHeader.slice(7).trim();
  let decoded;
  try {
    decoded = jwt.verify(bearerToken, getSdkAccessTokenSecret());
  } catch {
    throw new AppError("Invalid or expired access token", 401);
  }

  if (decoded?.typ !== "sdk" || !decoded?.sub || !decoded?.projectId) {
    throw new AppError("Invalid SDK access token", 401);
  }

  const project = await Project.findOne({
    _id: decoded.projectId,
    status: "active",
  })
    .select("_id publicKey allowedOrigins")
    .lean();
  if (!project) {
    throw new AppError("Project not found or inactive", 404);
  }

  assertProjectCorsOrigin(req, res, project);

  const requestedPublicKey =
    req.query?.public_key || req.headers?.["x-public-key"] || null;
  if (requestedPublicKey && project.publicKey !== requestedPublicKey) {
    throw new AppError("Token does not match requested project", 403);
  }

  const endUser = await EndUser.findOne({
    _id: decoded.sub,
    projectId: project._id,
  }).lean();
  if (!endUser) {
    throw new AppError("User not found", 401);
  }
  if (endUser.isBlocked) {
    throw new AppError(
      "This account has been suspended by the project administrator.",
      403,
    );
  }

  return successResponse(res, "User info fetched", {
    id: endUser._id,
    email: endUser.email,
    username: endUser.username,
    picture: endUser.picture || "",
    provider: endUser.provider || "local",
    isVerified: Boolean(endUser.isVerified),
    projectId: endUser.projectId,
  });
});

// ---------------------------
// SDK LOGOUT (Revokes SDK Refresh Session)
// ---------------------------
export const logout = catchAsync(async (req, res) => {
  const { refreshToken } = req.body || {};
  const now = new Date();
  const hasOrigin = Boolean(req.headers?.origin);

  if (refreshToken) {
    const hashed = hashToken(refreshToken);
    const existing = await Session.findOne({ token: hashed })
      .select("projectId familyId")
      .lean();
    if (hasOrigin && existing?.projectId) {
      const project = await Project.findOne({
        _id: existing.projectId,
        status: "active",
      })
        .select("allowedOrigins")
        .lean();
      assertProjectCorsOrigin(req, res, project);
    }
    if (existing?.familyId) {
      await Session.updateMany(
        { familyId: existing.familyId },
        { $set: { isValid: false, revokedAt: now } },
      );
    } else {
      await Session.updateOne(
        { token: hashed },
        { $set: { isValid: false, revokedAt: now } },
      );
    }
  } else if (req.headers.authorization?.startsWith("Bearer ")) {
    const bearerToken = req.headers.authorization.slice(7).trim();
    let decoded = null;
    try {
      decoded = jwt.verify(bearerToken, getSdkAccessTokenSecret());
    } catch {
      // Best-effort token revocation on logout; ignore invalid or expired access tokens
    }
    if (decoded?.typ === "sdk" && decoded?.sub && decoded?.projectId) {
      if (hasOrigin) {
        const project = await Project.findOne({
          _id: decoded.projectId,
          status: "active",
        })
          .select("allowedOrigins")
          .lean();
        assertProjectCorsOrigin(req, res, project);
      }
      await Session.updateMany(
        {
          endUserId: decoded.sub,
          projectId: decoded.projectId,
        },
        { $set: { isValid: false, revokedAt: now } },
      );
    }
  }

  return successResponse(res, "Logged out successfully");
});
