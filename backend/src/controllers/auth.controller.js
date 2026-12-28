import {
  getGoogleAuthURL,
  getGoogleUser,
} from "../services/auth/google.service.js";
import {
  getGithubAuthURL,
  getGithubUser,
} from "../services/auth/github.service.js";
import {
  getDiscordAuthURL,
  getDiscordUser,
} from "../services/auth/discord.service.js";
import {
  getLinkedinAuthURL,
  getLinkedinUser,
} from "../services/auth/linkedin.service.js";
import {
  getGitlabAuthURL,
  getGitlabUser,
} from "../services/auth/gitlab.service.js";
import {
  getTwitchAuthURL,
  getTwitchUser,
} from "../services/auth/twitch.service.js";
import {
  getBitbucketAuthURL,
  getBitbucketUser,
} from "../services/auth/bitbucket.service.js";
import {
  getMicrosoftAuthURL,
  getMicrosoftUser,
} from "../services/auth/microsoft.service.js";
import authService from "../services/auth/auth.service.js";
import { handleSDKCallback } from "./sdk.controller.js";
import sdkService from "../services/auth/sdk.service.js";
import { conf } from "../configs/env.js";
import EphemeralState from "../models/ephemeralState.model.js";
import { AppError } from "../utils/AppError.js";
import logger from "../utils/logger.js";
import {
  consumeOAuthState,
  createOAuthState,
  getAuthCookieOptions,
  hashToken,
  parseExpiryToMs,
} from "../utils/security.js";
import { isCloudflareWorkerRuntime } from "../utils/workerContext.js";
import crypto from "crypto";

const getOAuthCookieOptions = (req) =>
  getAuthCookieOptions(
    parseExpiryToMs(conf.accessTokenExpiry, 24 * 60 * 60 * 1000),
    req,
  );

const getRefreshCookieOptions = (req) =>
  getAuthCookieOptions(
    parseExpiryToMs(conf.refreshTokenExpiry, 10 * 24 * 60 * 60 * 1000),
    req,
  );

const notifyCliCallbackIfReachable = async (params) => {
  try {
    const parsedCli = new URL(conf.cliUrl);
    const isLoopback = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(
      parsedCli.hostname,
    );
    if (isCloudflareWorkerRuntime() && isLoopback) {
      logger.warn(
        "[Social Auth] Skipping localhost CLI callback from Cloudflare Workers runtime",
      );
      return;
    }
    await fetch(`${conf.cliUrl}/cli-update?${params.toString()}`, {
      signal: AbortSignal.timeout(3000),
    });
  } catch (error) {
    logger.error("[Social Auth] CLI callback failed:", error.message);
  }
};

const resolveVerifiedState = async (state) => {
  const verified = await consumeOAuthState(state);
  if (!verified) {
    return null;
  }
  return {
    cli: verified.type === "cli",
    sdkRequest: verified.sdkRequest || null,
  };
};

/* ============================================================
   SOCIAL AUTH HANDLER (TRANSPORT LAYER)
   ============================================================ */
const processSocialAuth = async (res, req, userData, context = {}) => {
  try {
    const result = await authService.handleSocialAuth(req, userData, context);

    // SDK Flow callback
    if (result.endUser) {
      req.query.sdk_request = result.sdkRequestId;
      return await handleSDKCallback(
        req,
        res,
        result.endUser,
        result.provider,
        result.sdkRequestId,
      );
    }

    // Developer Login (Cookies & Redirects)
    const { developer, accessToken, refreshToken, cli } = result;

    res.cookie("accessToken", accessToken, getOAuthCookieOptions(req));
    res.cookie("refreshToken", refreshToken, getRefreshCookieOptions(req));

    if (cli === "true" || cli === true) {
      const params = new URLSearchParams({
        name: developer.username,
        email: developer.email,
        id: String(developer._id),
        provider: userData.provider,
      });
      await notifyCliCallbackIfReachable(params);
      return res.send("<script>window.close();</script>");
    }

    return res.redirect(`${conf.frontendUrl}/dashboard`);
  } catch (err) {
    logger.error("[Social Auth] Process error:", err.message);
    if (res.headersSent) return;
    const statusCode =
      err instanceof AppError && err.statusCode ? err.statusCode : 500;
    return res.status(statusCode).json({
      success: false,
      message: err instanceof AppError ? err.message : "Authentication failed",
    });
  }
};

const getContextFromReq = (req) => {
  if (req.query.sdk === "true")
    return { type: "sdk", sdk_request: req.query.sdk_request };
  if (req.query.cli === "true") return { type: "cli" };
  return { type: "dev" };
};

/* ============================================================
   GOOGLE
   ============================================================ */
export async function googleLogin(req, res) {
  try {
    const context = getContextFromReq(req);
    const state = await createOAuthState(context);
    res.redirect(getGoogleAuthURL(context, state));
  } catch (err) {
    logger.error("[Google Login] Error:", err.message);
    res
      .status(500)
      .json({ success: false, message: "Could not start Google login" });
  }
}

export async function googleCallback(req, res) {
  const { code, state } = req.query;

  if (!code) {
    return res.redirect(`${conf.frontendUrl}/auth/callback?error=missing_code`);
  }

  const context = await resolveVerifiedState(state);
  if (!context) {
    return res.redirect(`${conf.frontendUrl}/login?error=invalid_state`);
  }

  let sdkErrorBase = null;
  if (context.sdkRequest) {
    try {
      const authReq = await sdkService.getAuthRequest(context.sdkRequest);
      if (authReq?.redirectUri) {
        const u = new URL(authReq.redirectUri);
        sdkErrorBase = u.origin + u.pathname;
      }
    } catch (_e) {
      /* fall back to AuthSphere */
    }
  }

  const redirectError = (errorCode) => {
    if (sdkErrorBase) {
      return res.redirect(`${sdkErrorBase}?error=${errorCode}`);
    }
    return res.redirect(`${conf.frontendUrl}/login?error=${errorCode}`);
  };

  try {
    const googleUser = await getGoogleUser(code);

    const result = await authService.handleSocialAuth(
      req,
      {
        email: googleUser.email,
        emailVerified: googleUser.email_verified,
        username: googleUser.name,
        picture: googleUser.picture,
        provider: "Google",
        providerId: googleUser.sub,
      },
      context,
    );

    if (result.endUser) {
      req.query.sdk_request = result.sdkRequestId;
      return await handleSDKCallback(
        req,
        res,
        result.endUser,
        result.provider,
        result.sdkRequestId,
      );
    }

    const { developer, accessToken, refreshToken, cli } = result;

    if (cli === "true" || cli === true) {
      res.cookie("accessToken", accessToken, getOAuthCookieOptions(req));
      res.cookie("refreshToken", refreshToken, getRefreshCookieOptions(req));
      const params = new URLSearchParams({
        name: developer.username,
        email: developer.email,
        id: String(developer._id),
        provider: "Google",
      });
      await notifyCliCallbackIfReachable(params);
      return res.send("<script>window.close();</script>");
    }

    res.cookie("accessToken", accessToken, getOAuthCookieOptions(req));
    res.cookie("refreshToken", refreshToken, getRefreshCookieOptions(req));

    const bridgeToken = crypto.randomBytes(32).toString("hex");
    try {
      await EphemeralState.create({
        key: `oauth:bridge:${hashToken(bridgeToken)}`,
        value: { userId: String(developer._id), provider: "Google" },
        expiresAt: new Date(Date.now() + 60 * 1000),
      });
    } catch (_e) {
      // Non-fatal: cookies are already set; bridge token is supplementary
    }

    return res.redirect(
      `${conf.frontendUrl}/auth/callback?token=${bridgeToken}`,
    );
  } catch (err) {
    logger.error("[Google OAuth] Callback error:", err.message);

    if (err instanceof AppError) {
      switch (err.message) {
        case "DUPLICATE_CALLBACK":
          return res.status(200).send("<script>window.close();</script>");
        case "INVALID_GRANT":
          return redirectError("session_expired");
        case "USERINFO_FETCH_FAILED":
        case "USERINFO_INVALID":
        case "TOKEN_EXCHANGE_FAILED":
          return redirectError("google_auth_failed");
        case "Invalid or expired SDK request":
          return redirectError("session_expired");
        default:
          return redirectError("auth_failed");
      }
    }

    return redirectError("auth_failed");
  }
}

/**
 * Frontend calls this after being redirected to /auth/callback?token=...
 */
export async function exchangeSession(req, res) {
  const { token } = req.params;
  if (!token) {
    return res
      .status(400)
      .json({ success: false, message: "Missing session token" });
  }

  try {
    const record = await EphemeralState.findOneAndDelete({
      key: `oauth:bridge:${hashToken(token)}`,
      expiresAt: { $gt: new Date() },
    }).lean();
    if (!record?.value) {
      return res.status(400).json({
        success: false,
        message: "Session token expired or invalid",
      });
    }

    const { userId, provider } = record.value;
    return res.status(200).json({
      success: true,
      message: "Authentication successful",
      provider,
      userId,
    });
  } catch (err) {
    logger.error("[Auth] Session exchange error:", err.message);
    return res.status(500).json({
      success: false,
      message: "Failed to exchange session token",
    });
  }
}

/* ============================================================
   GITHUB
   ============================================================ */
export async function githubLogin(req, res) {
  try {
    const context = getContextFromReq(req);
    const state = await createOAuthState(context);
    res.redirect(getGithubAuthURL(context, state));
  } catch (err) {
    logger.error("[GitHub Login] Error:", err.message);
    res
      .status(500)
      .json({ success: false, message: "Could not start GitHub login" });
  }
}

export async function githubCallback(req, res) {
  try {
    const { code, state } = req.query;
    if (!code) {
      return res
        .status(400)
        .json({ success: false, message: "Missing authorization code" });
    }

    const context = await resolveVerifiedState(state);
    if (!context) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or expired OAuth state" });
    }

    const githubUser = await getGithubUser(code);
    await processSocialAuth(
      res,
      req,
      {
        email: githubUser.email,
        emailVerified: githubUser.emailVerified,
        username: githubUser.login,
        picture: githubUser.avatar,
        provider: "GitHub",
        providerId: String(githubUser.id),
      },
      context,
    );
  } catch (err) {
    logger.error("[GitHub Callback] Error:", err.message);
    if (res.headersSent) return;
    res
      .status(500)
      .json({ success: false, message: "GitHub authentication failed" });
  }
}

/* ============================================================
   DISCORD
   ============================================================ */
export async function discordLogin(req, res) {
  try {
    const context = getContextFromReq(req);
    const state = await createOAuthState(context);
    res.redirect(getDiscordAuthURL(context, state));
  } catch (err) {
    logger.error("[Discord Login] Error:", err.message);
    res
      .status(500)
      .json({ success: false, message: "Could not start Discord login" });
  }
}

export async function discordCallback(req, res) {
  try {
    const { code, state } = req.query;
    if (!code) {
      return res
        .status(400)
        .json({ success: false, message: "Missing authorization code" });
    }

    const context = await resolveVerifiedState(state);
    if (!context) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or expired OAuth state" });
    }

    const discordUser = await getDiscordUser(code);
    await processSocialAuth(
      res,
      req,
      {
        email: discordUser.email,
        emailVerified: discordUser.emailVerified,
        username: discordUser.username,
        picture: discordUser.avatar,
        provider: "Discord",
        providerId: discordUser.id,
      },
      context,
    );
  } catch (err) {
    logger.error("[Discord Callback] Error:", err.message);
    if (res.headersSent) return;
    res
      .status(500)
      .json({ success: false, message: "Discord authentication failed" });
  }
}

/* ============================================================
   OTHER PROVIDERS (LINKEDIN, GITLAB, TWITCH, BITBUCKET, MICROSOFT)
   ============================================================ */
export async function linkedinLogin(req, res) {
  try {
    const context = getContextFromReq(req);
    const state = await createOAuthState(context);
    res.redirect(getLinkedinAuthURL(context, state));
  } catch (err) {
    logger.error("[LinkedIn Login] Error:", err.message);
    res.status(500).json({ success: false, message: "LinkedIn login failed" });
  }
}

export async function linkedinCallback(req, res) {
  try {
    const { code, state } = req.query;
    if (!code) {
      return res
        .status(400)
        .json({ success: false, message: "Missing authorization code" });
    }
    const context = await resolveVerifiedState(state);
    if (!context) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or expired OAuth state" });
    }
    const user = await getLinkedinUser(code);
    await processSocialAuth(
      res,
      req,
      {
        email: user.email,
        emailVerified: user.emailVerified,
        username: user.username,
        picture: user.picture,
        provider: "LinkedIn",
        providerId: user.sub,
      },
      context,
    );
  } catch (err) {
    logger.error("[LinkedIn Callback] Error:", err.message);
    if (res.headersSent) return;
    res
      .status(500)
      .json({ success: false, message: "LinkedIn authentication failed" });
  }
}

export async function gitlabLogin(req, res) {
  try {
    const context = getContextFromReq(req);
    const state = await createOAuthState(context);
    res.redirect(getGitlabAuthURL(context, state));
  } catch (err) {
    logger.error("[GitLab Login] Error:", err.message);
    res.status(500).json({ success: false, message: "GitLab login failed" });
  }
}

export async function gitlabCallback(req, res) {
  try {
    const { code, state } = req.query;
    if (!code) {
      return res
        .status(400)
        .json({ success: false, message: "Missing authorization code" });
    }
    const context = await resolveVerifiedState(state);
    if (!context) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or expired OAuth state" });
    }
    const user = await getGitlabUser(code);
    await processSocialAuth(
      res,
      req,
      {
        email: user.email,
        emailVerified: user.emailVerified,
        username: user.username,
        picture: user.picture,
        provider: "GitLab",
        providerId: user.sub,
      },
      context,
    );
  } catch (err) {
    logger.error("[GitLab Callback] Error:", err.message);
    if (res.headersSent) return;
    res
      .status(500)
      .json({ success: false, message: "GitLab authentication failed" });
  }
}

export async function twitchLogin(req, res) {
  try {
    const context = getContextFromReq(req);
    const state = await createOAuthState(context);
    res.redirect(getTwitchAuthURL(context, state));
  } catch (err) {
    logger.error("[Twitch Login] Error:", err.message);
    res.status(500).json({ success: false, message: "Twitch login failed" });
  }
}

export async function twitchCallback(req, res) {
  try {
    const { code, state } = req.query;
    if (!code) {
      return res
        .status(400)
        .json({ success: false, message: "Missing authorization code" });
    }
    const context = await resolveVerifiedState(state);
    if (!context) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or expired OAuth state" });
    }
    const user = await getTwitchUser(code);
    await processSocialAuth(
      res,
      req,
      {
        email: user.email,
        username: user.username,
        picture: user.picture,
        provider: "Twitch",
        providerId: user.sub,
      },
      context,
    );
  } catch (err) {
    logger.error("[Twitch Callback] Error:", err.message);
    if (res.headersSent) return;
    res
      .status(500)
      .json({ success: false, message: "Twitch authentication failed" });
  }
}

export async function bitbucketLogin(req, res) {
  try {
    const context = getContextFromReq(req);
    const state = await createOAuthState(context);
    res.redirect(getBitbucketAuthURL(context, state));
  } catch (err) {
    logger.error("[Bitbucket Login] Error:", err.message);
    res.status(500).json({ success: false, message: "Bitbucket login failed" });
  }
}

export async function bitbucketCallback(req, res) {
  try {
    const { code, state } = req.query;
    if (!code) {
      return res
        .status(400)
        .json({ success: false, message: "Missing authorization code" });
    }
    const context = await resolveVerifiedState(state);
    if (!context) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or expired OAuth state" });
    }
    const user = await getBitbucketUser(code);
    await processSocialAuth(
      res,
      req,
      {
        email: user.email,
        emailVerified: user.emailVerified,
        username: user.username,
        picture: user.picture,
        provider: "Bitbucket",
        providerId: user.sub,
      },
      context,
    );
  } catch (err) {
    logger.error("[Bitbucket Callback] Error:", err.message);
    if (res.headersSent) return;
    res
      .status(500)
      .json({ success: false, message: "Bitbucket authentication failed" });
  }
}

export async function microsoftLogin(req, res) {
  try {
    const context = getContextFromReq(req);
    const state = await createOAuthState(context);
    res.redirect(getMicrosoftAuthURL(context, state));
  } catch (err) {
    logger.error("[Microsoft Login] Error:", err.message);
    res.status(500).json({ success: false, message: "Microsoft login failed" });
  }
}

export async function microsoftCallback(req, res) {
  try {
    const { code, state } = req.query;
    if (!code) {
      return res
        .status(400)
        .json({ success: false, message: "Missing authorization code" });
    }
    const context = await resolveVerifiedState(state);
    if (!context) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or expired OAuth state" });
    }
    const user = await getMicrosoftUser(code);
    await processSocialAuth(
      res,
      req,
      {
        email: user.email,
        username: user.username,
        picture: user.picture,
        provider: "Microsoft",
        providerId: user.sub,
      },
      context,
    );
  } catch (err) {
    logger.error("[Microsoft Callback] Error:", err.message);
    if (res.headersSent) return;
    res
      .status(500)
      .json({ success: false, message: "Microsoft authentication failed" });
  }
}
