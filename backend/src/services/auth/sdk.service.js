import Project from "../../models/project.model.js";
import EndUser from "../../models/endUsers.models.js";
import Session from "../../models/session.model.js";
import EphemeralState from "../../models/ephemeralState.model.js";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { sendVerificationOTP } from "./email.service.js";
import { logEvent } from "../../utils/auditLogger.js";
import { triggerWebhook } from "../../utils/webhookSender.js";
import { isPasswordPwned } from "../../utils/pwnedPassword.js";
import {
  getSdkAccessTokenSecret,
  hashToken,
  safeEqual,
} from "../../utils/security.js";

const MAX_OTP_ATTEMPTS = 5;
const generateOtp = () => crypto.randomInt(100000, 1000000).toString();

class SDKService {
  constructor() {
    this.AUTH_REQUEST_TTL = 10 * 60; // seconds
    this.AUTH_CODE_TTL = 10 * 60; // seconds
  }

  async validateAuthorizeRequest(params) {
    const {
      public_key,
      project_id,
      redirect_uri,
      provider,
      response_type,
      code_challenge_method,
    } = params;

    if (response_type !== "code")
      throw new Error("Only authorization code flow is supported");
    if (code_challenge_method !== "S256")
      throw new Error("Only S256 PKCE method is supported");

    const project = await Project.findOne({
      publicKey: public_key,
      _id: project_id,
      status: "active",
    });
    if (!project) throw new Error("Invalid public key or inactive project");

    if (!project.redirectUris.includes(redirect_uri))
      throw new Error("Redirect URI not registered");

    const projectProvidersLower = project.providers.map((p) => p.toLowerCase());
    if (!projectProvidersLower.includes(provider.toLowerCase())) {
      const error = new Error(
        `${provider} not enabled for project ${project.name}`,
      );
      error.isProviderNotEnabled = true;
      error.provider = provider;
      error.projectName = project.name;
      throw error;
    }

    return project;
  }

  async createAuthRequest(params, projectId) {
    const requestId = crypto.randomBytes(16).toString("hex");
    const data = {
      ...params,
      redirectUri: params.redirect_uri || params.redirectUri,
      publicKey: params.public_key || params.publicKey,
      codeChallenge: params.code_challenge || params.codeChallenge,
      codeChallengeMethod:
        params.code_challenge_method || params.codeChallengeMethod,
      projectId: projectId.toString(),
      createdAt: Date.now(),
    };

    await EphemeralState.create({
      key: `sdk:authRequest:${hashToken(requestId)}`,
      value: data,
      expiresAt: new Date(Date.now() + this.AUTH_REQUEST_TTL * 1000),
    });

    return requestId;
  }

  async getAuthRequest(requestId) {
    if (!requestId) return undefined;
    const record = await EphemeralState.findOne({
      key: `sdk:authRequest:${hashToken(requestId)}`,
      expiresAt: { $gt: new Date() },
    }).lean();
    return record?.value;
  }

  async handleEmailVerification(endUser, project, sdk_request, reqInfo) {
    if (project?.settings?.requireEmailVerification && !endUser.isVerified) {
      const otp = generateOtp();
      endUser.verificationOTP = hashToken(otp);
      endUser.verificationOTPExpiry = new Date(Date.now() + 10 * 60 * 1000);
      endUser.verificationOTPAttempts = 0;
      await endUser.save();

      await sendVerificationOTP(
        endUser.email,
        otp,
        project.name,
        project.emailTemplate,
        {
          ...reqInfo,
          requestId: sdk_request,
          projectId: project._id,
        },
      );

      return true; // Verification required
    }
    return false;
  }

  async issueAuthCode(authRequest, endUser) {
    const code = crypto.randomBytes(32).toString("hex");
    const data = {
      ...authRequest,
      endUser: endUser?.toObject ? endUser.toObject() : endUser,
      createdAt: Date.now(),
    };

    await EphemeralState.create({
      key: `sdk:authCode:${hashToken(code)}`,
      value: data,
      expiresAt: new Date(Date.now() + this.AUTH_CODE_TTL * 1000),
    });

    return code;
  }

  async getAuthCode(code) {
    if (!code) return undefined;
    const record = await EphemeralState.findOne({
      key: `sdk:authCode:${hashToken(code)}`,
      expiresAt: { $gt: new Date() },
    }).lean();
    return record?.value;
  }

  async consumeAuthCode(code) {
    if (!code) return undefined;
    const record = await EphemeralState.findOneAndDelete({
      key: `sdk:authCode:${hashToken(code)}`,
      expiresAt: { $gt: new Date() },
    }).lean();
    return record?.value;
  }

  async deleteAuthCode(code) {
    if (!code) return;
    await EphemeralState.deleteOne({
      key: `sdk:authCode:${hashToken(code)}`,
    });
  }

  async deleteAuthRequest(requestId) {
    if (!requestId) return;
    await EphemeralState.deleteOne({
      key: `sdk:authRequest:${hashToken(requestId)}`,
    });
  }

  async verifyPKCE(authData, code_verifier) {
    if (authData.codeChallenge) {
      if (!code_verifier) throw new Error("Missing code_verifier");

      const hash = crypto
        .createHash("sha256")
        .update(code_verifier)
        .digest("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=/g, "");

      if (hash !== authData.codeChallenge)
        throw new Error("Code verifier failed");
    }
  }

  async createSession(endUser, project, reqInfo) {
    const tokenSettings = project.settings?.tokenValidity || {};
    const accessSeconds = tokenSettings.accessToken || 900;
    const refreshSeconds = tokenSettings.refreshToken || 604800;

    const refreshToken = crypto.randomBytes(40).toString("hex");
    await Session.create({
      token: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + refreshSeconds * 1000),
      endUserId: endUser._id,
      projectId: project._id,
      userAgent: reqInfo.userAgent,
      ipAddress: reqInfo.ip,
      isValid: true,
    });

    const accessToken = jwt.sign(
      {
        sub: endUser._id,
        projectId: project._id,
        email: endUser.email,
        username: endUser.username,
        typ: "sdk",
      },
      getSdkAccessTokenSecret(),
      { expiresIn: accessSeconds },
    );

    return {
      accessToken,
      refreshToken,
      expiresAt: Date.now() + accessSeconds * 1000,
    };
  }

  async registerLocal(data, reqInfo) {
    const {
      email,
      password,
      username,
      actualPublicKey,
      projectId,
      sdk_request,
    } = data;
    const normalizedEmail = email.toLowerCase().trim();

    const project = await Project.findOne({
      publicKey: actualPublicKey,
      _id: projectId,
      status: "active",
    });
    if (!project) throw new Error("Project not found");

    const existingUser = await EndUser.findOne({
      email: normalizedEmail,
      projectId: project._id,
    });
    if (existingUser) throw new Error("User already exists");

    const isPwned = await isPasswordPwned(password);
    if (isPwned) {
      throw new Error(
        "This password has appeared in a data breach. Please choose a different password.",
      );
    }

    const otp = generateOtp();
    const user = await EndUser.create({
      email: normalizedEmail,
      password,
      username,
      projectId: project._id,
      provider: "local",
      isVerified: false,
      verificationOTP: hashToken(otp),
      verificationOTPExpiry: new Date(Date.now() + 10 * 60 * 1000),
      verificationOTPAttempts: 0,
    });

    await sendVerificationOTP(email, otp, project.name, project.emailTemplate, {
      ...reqInfo,
      requestId: sdk_request || "N/A",
      projectId: project._id,
    });

    await logEvent({
      developerId: project.developer,
      projectId: project._id,
      action: "USER_REGISTERED",
      description: `New local user (${email}) registered. OTP sent.`,
      category: "user",
      actor: {
        type: "user",
        id: user._id.toString(),
        name: user.username || email,
      },
      metadata: { ...reqInfo, resourceId: user._id },
    });

    triggerWebhook(project._id, "user.registered", {
      userId: user._id,
      email: user.email,
      username: user.username,
      provider: "local",
      timestamp: new Date().toISOString(),
    });

    return { user, project };
  }

  async getProjectAndUser(projectId, email) {
    const project = await Project.findById(projectId);
    if (!project || project.status !== "active")
      throw new Error("Project not found or inactive");

    const user = await EndUser.findOne({
      email: email.toLowerCase().trim(),
      projectId: project._id,
    });
    // user might be null if strictly fetching context for new social user, but usually we expect it.

    return { project, user };
  }

  async loginLocal(data) {
    const { email, password, actualPublicKey, projectId } = data;
    const normalizedEmail = email.toLowerCase().trim();

    const project = await Project.findOne({
      publicKey: actualPublicKey,
      _id: projectId,
      status: "active",
    });
    if (!project) throw new Error("Project not found");

    const user = await EndUser.findOne({
      email: normalizedEmail,
      projectId: project._id,
    }).select("+password");
    if (!user) throw new Error("Invalid credentials");

    if (user.isBlocked) {
      throw new Error(
        "This account has been suspended by the project administrator.",
      );
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw new Error("Invalid credentials");

    return { user, project };
  }

  async verifyOTP(email, otp, actualPublicKey) {
    const project = await Project.findOne({
      publicKey: actualPublicKey,
      status: "active",
    });
    if (!project) throw new Error("Project not found");

    const user = await EndUser.findOne({
      email: email.toLowerCase().trim(),
      projectId: project._id,
    }).select(
      "+verificationOTP +verificationOTPExpiry +verificationOTPAttempts",
    );

    if (
      !user ||
      !user.verificationOTP ||
      !user.verificationOTPExpiry ||
      user.verificationOTPExpiry <= new Date()
    ) {
      throw new Error("Invalid or expired OTP");
    }

    const currentOtpHash = user.verificationOTP;

    if ((user.verificationOTPAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      await EndUser.updateOne(
        {
          _id: user._id,
          verificationOTP: currentOtpHash,
          verificationOTPAttempts: { $gte: MAX_OTP_ATTEMPTS },
        },
        {
          $unset: { verificationOTP: 1, verificationOTPExpiry: 1 },
          $set: { verificationOTPAttempts: 0 },
        },
      );
      throw new Error("Too many invalid attempts. Please request a new OTP.");
    }

    const candidateHash = hashToken(String(otp).trim());
    if (!safeEqual(candidateHash, currentOtpHash)) {
      const incremented = await EndUser.findOneAndUpdate(
        {
          _id: user._id,
          verificationOTP: currentOtpHash,
          verificationOTPExpiry: { $gt: new Date() },
        },
        { $inc: { verificationOTPAttempts: 1 } },
        { new: true },
      ).select("+verificationOTPAttempts");

      if (
        incremented &&
        incremented.verificationOTPAttempts >= MAX_OTP_ATTEMPTS
      ) {
        await EndUser.updateOne(
          {
            _id: user._id,
            verificationOTP: currentOtpHash,
            verificationOTPAttempts: { $gte: MAX_OTP_ATTEMPTS },
          },
          {
            $unset: { verificationOTP: 1, verificationOTPExpiry: 1 },
            $set: { verificationOTPAttempts: 0 },
          },
        );
        throw new Error("Too many invalid attempts. Please request a new OTP.");
      }

      throw new Error("Invalid or expired OTP");
    }

    const verifiedUser = await EndUser.findOneAndUpdate(
      {
        _id: user._id,
        verificationOTP: currentOtpHash,
        verificationOTPExpiry: { $gt: new Date() },
        $or: [
          { verificationOTPAttempts: { $exists: false } },
          { verificationOTPAttempts: { $lt: MAX_OTP_ATTEMPTS } },
        ],
      },
      {
        $set: { isVerified: true, verificationOTPAttempts: 0 },
        $unset: { verificationOTP: 1, verificationOTPExpiry: 1 },
      },
      { new: true },
    );

    if (!verifiedUser) {
      throw new Error("Invalid or expired OTP");
    }

    await logEvent({
      projectId: verifiedUser.projectId,
      action: "USER_VERIFIED",
      description: `User (${verifiedUser.email}) successfully verified their email via OTP.`,
      category: "user",
      actor: {
        type: "user",
        id: verifiedUser._id.toString(),
        name: verifiedUser.email,
      },
      metadata: { resourceId: verifiedUser._id },
    });

    return { user: verifiedUser, project };
  }

  async resendOTP(email, actualPublicKey, sdk_request, reqInfo) {
    const project = await Project.findOne({
      publicKey: actualPublicKey,
      status: "active",
    });
    if (!project) throw new Error("Project not found");

    const user = await EndUser.findOne({
      email: email.toLowerCase().trim(),
      projectId: project._id,
    });
    if (!user) throw new Error("User not found");

    const otp = generateOtp();
    user.verificationOTP = hashToken(otp);
    user.verificationOTPExpiry = new Date(Date.now() + 10 * 60 * 1000);
    user.verificationOTPAttempts = 0;
    await user.save();

    await sendVerificationOTP(email, otp, project.name, project.emailTemplate, {
      ...reqInfo,
      requestId: sdk_request,
      projectId: project._id,
    });

    await logEvent({
      projectId: project._id,
      action: "OTP_RESENT",
      description: `Verification OTP resent to ${email}.`,
      category: "user",
      actor: { type: "user", id: user._id.toString(), name: email },
      metadata: { ...reqInfo, resourceId: user._id },
    });
  }
}

export default new SDKService();
