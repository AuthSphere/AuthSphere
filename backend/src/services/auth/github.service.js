import { conf } from "../../configs/env.js";
import { AppError } from "../../utils/AppError.js";
import logger from "../../utils/logger.js";

/**
 * Returns GitHub OAuth authorization URL
 */
export function getGithubAuthURL(context = { type: "dev" }, customState) {
  let state = customState || "dev";
  if (!customState) {
    if (context.type === "sdk" && context.sdk_request) {
      state = `sdk:${context.sdk_request}`;
    }
    if (context.type === "cli") state = "cli";
  }

  const params = new URLSearchParams({
    client_id: conf.GITHUB_CLIENT_ID,
    redirect_uri: conf.GITHUB_REDIRECT_URI,
    scope: "read:user user:email",
    allow_signup: "true",
    state,
  });

  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

/**
 * Exchange code for access token and get user info
 */
export async function getGithubUser(code) {
  if (!code) throw new AppError("No code provided from GitHub callback", 400);

  let tokenData;
  try {
    const tokenRes = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: conf.GITHUB_CLIENT_ID,
          client_secret: conf.GITHUB_CLIENT_SECRET,
          code,
          redirect_uri: conf.GITHUB_REDIRECT_URI,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      logger.error("[GitHub OAuth] Token exchange failed:", tokenData);
      throw new AppError("GitHub token exchange failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[GitHub OAuth] Token exchange failed:", err.message);
    throw new AppError("GitHub token exchange failed", 502);
  }

  const { access_token } = tokenData;
  const authHeaders = {
    Authorization: `token ${access_token}`,
    "User-Agent": "AuthSphere",
    Accept: "application/json",
  };

  let userData;
  try {
    const userRes = await fetch("https://api.github.com/user", {
      headers: authHeaders,
      signal: AbortSignal.timeout(10_000),
    });
    userData = await userRes.json().catch(() => ({}));
    if (!userRes.ok) {
      logger.error("[GitHub OAuth] User fetch failed:", userData);
      throw new AppError("GitHub user info fetch failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[GitHub OAuth] User fetch failed:", err.message);
    throw new AppError("GitHub user info fetch failed", 502);
  }

  let primaryEmail;
  let emailVerified = false;
  try {
    const emailsRes = await fetch("https://api.github.com/user/emails", {
      headers: authHeaders,
      signal: AbortSignal.timeout(10_000),
    });
    if (emailsRes.ok) {
      const emailsData = await emailsRes.json().catch(() => []);
      const primary = Array.isArray(emailsData)
        ? emailsData.find((e) => e.primary)
        : undefined;
      primaryEmail = primary?.email;
      emailVerified = Boolean(primary?.verified);
    }
  } catch (err) {
    logger.warn(
      "[GitHub OAuth] Email fetch failed, continuing without email:",
      err.message,
    );
  }

  return {
    id: userData.id,
    login: userData.login,
    name: userData.name,
    email: primaryEmail,
    emailVerified,
    avatar: userData.avatar_url,
  };
}
