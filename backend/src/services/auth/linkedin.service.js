import { conf } from "../../configs/env.js";
import { AppError } from "../../utils/AppError.js";
import logger from "../../utils/logger.js";

/**
 * Returns LinkedIn OAuth 2.0 authorization URL
 */
export function getLinkedinAuthURL(context = { type: "dev" }, customState) {
  let state = customState || "dev";
  if (!customState) {
    if (context.type === "sdk" && context.sdk_request)
      state = `sdk:${context.sdk_request}`;
    if (context.type === "cli") state = "cli";
  }

  const params = new URLSearchParams({
    client_id: conf.LINKEDIN_CLIENT_ID,
    redirect_uri: conf.LINKEDIN_REDIRECT_URI,
    response_type: "code",
    scope: "openid profile email",
    state,
  });

  return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
}

/**
 * Exchanges authorization code for access token and fetches user info
 */
export async function getLinkedinUser(code) {
  if (!code) throw new AppError("No code provided from LinkedIn callback", 400);

  let tokenData;
  try {
    const tokenRes = await fetch(
      "https://www.linkedin.com/oauth/v2/accessToken",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          client_id: conf.LINKEDIN_CLIENT_ID,
          client_secret: conf.LINKEDIN_CLIENT_SECRET,
          redirect_uri: conf.LINKEDIN_REDIRECT_URI,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      logger.error("[LinkedIn OAuth] Token exchange failed:", tokenData);
      throw new AppError("LinkedIn token exchange failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[LinkedIn OAuth] Token exchange failed:", err.message);
    throw new AppError("LinkedIn token exchange failed", 502);
  }

  let userData;
  try {
    const userRes = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    userData = await userRes.json().catch(() => ({}));
    if (!userRes.ok) {
      logger.error("[LinkedIn OAuth] Userinfo fetch failed:", userData);
      throw new AppError("LinkedIn user info fetch failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[LinkedIn OAuth] Userinfo fetch failed:", err.message);
    throw new AppError("LinkedIn user info fetch failed", 502);
  }

  return {
    sub: userData.sub,
    email: userData.email,
    emailVerified: userData.email_verified,
    name: userData.name,
    picture: userData.picture,
    username: userData.given_name || userData.name?.split(" ")[0],
  };
}
