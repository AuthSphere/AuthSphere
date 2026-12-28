import { conf } from "../../configs/env.js";
import { AppError } from "../../utils/AppError.js";
import logger from "../../utils/logger.js";

/**
 * Returns GitLab OAuth 2.0 authorization URL
 */
export function getGitlabAuthURL(context = { type: "dev" }, customState) {
  let state = customState || "dev";
  if (!customState) {
    if (context.type === "sdk" && context.sdk_request)
      state = `sdk:${context.sdk_request}`;
    if (context.type === "cli") state = "cli";
  }

  const params = new URLSearchParams({
    client_id: conf.GITLAB_CLIENT_ID,
    redirect_uri: conf.GITLAB_REDIRECT_URI,
    response_type: "code",
    scope: "read_user openid email profile",
    state,
  });

  return `https://gitlab.com/oauth/authorize?${params.toString()}`;
}

/**
 * Exchanges authorization code for access token and fetches user info
 */
export async function getGitlabUser(code) {
  if (!code) throw new AppError("No code provided from GitLab callback", 400);

  let tokenData;
  try {
    const tokenRes = await fetch("https://gitlab.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: conf.GITLAB_CLIENT_ID,
        client_secret: conf.GITLAB_CLIENT_SECRET,
        code,
        grant_type: "authorization_code",
        redirect_uri: conf.GITLAB_REDIRECT_URI,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      logger.error("[GitLab OAuth] Token exchange failed:", tokenData);
      throw new AppError("GitLab token exchange failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[GitLab OAuth] Token exchange failed:", err.message);
    throw new AppError("GitLab token exchange failed", 502);
  }

  let userData;
  try {
    const userRes = await fetch("https://gitlab.com/api/v4/user", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    userData = await userRes.json().catch(() => ({}));
    if (!userRes.ok) {
      logger.error("[GitLab OAuth] Userinfo fetch failed:", userData);
      throw new AppError("GitLab user info fetch failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[GitLab OAuth] Userinfo fetch failed:", err.message);
    throw new AppError("GitLab user info fetch failed", 502);
  }

  return {
    sub: String(userData.id),
    email: userData.email,
    emailVerified:
      userData.confirmed_at !== undefined
        ? Boolean(userData.confirmed_at)
        : undefined,
    name: userData.name || userData.username,
    picture: userData.avatar_url,
    username: userData.username,
  };
}
