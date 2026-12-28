import { conf } from "../../configs/env.js";
import { AppError } from "../../utils/AppError.js";
import logger from "../../utils/logger.js";

/**
 * Returns Microsoft (Azure AD) OAuth 2.0 authorization URL
 */
export function getMicrosoftAuthURL(context = { type: "dev" }, customState) {
  let state = customState || "dev";
  if (!customState) {
    if (context.type === "sdk" && context.sdk_request)
      state = `sdk:${context.sdk_request}`;
    if (context.type === "cli") state = "cli";
  }

  const params = new URLSearchParams({
    client_id: conf.MICROSOFT_CLIENT_ID,
    redirect_uri: conf.MICROSOFT_REDIRECT_URI,
    response_type: "code",
    scope: "openid profile email User.Read",
    response_mode: "query",
    state,
  });

  return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`;
}

/**
 * Exchanges authorization code for access token and fetches user info
 */
export async function getMicrosoftUser(code) {
  if (!code)
    throw new AppError("No code provided from Microsoft callback", 400);

  let tokenData;
  try {
    const tokenRes = await fetch(
      "https://login.microsoftonline.com/common/oauth2/v2.0/token",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: conf.MICROSOFT_CLIENT_ID,
          client_secret: conf.MICROSOFT_CLIENT_SECRET,
          code,
          grant_type: "authorization_code",
          redirect_uri: conf.MICROSOFT_REDIRECT_URI,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      logger.error("[Microsoft OAuth] Token exchange failed:", tokenData);
      throw new AppError("Microsoft token exchange failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[Microsoft OAuth] Token exchange failed:", err.message);
    throw new AppError("Microsoft token exchange failed", 502);
  }

  let userData;
  try {
    const userRes = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    userData = await userRes.json().catch(() => ({}));
    if (!userRes.ok) {
      logger.error("[Microsoft OAuth] Userinfo fetch failed:", userData);
      throw new AppError("Microsoft user info fetch failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[Microsoft OAuth] Userinfo fetch failed:", err.message);
    throw new AppError("Microsoft user info fetch failed", 502);
  }

  return {
    sub: userData.id,
    email: userData.mail || userData.userPrincipalName,
    name: userData.displayName,
    picture: null,
    username: userData.displayName?.split(" ")[0]?.toLowerCase(),
  };
}
