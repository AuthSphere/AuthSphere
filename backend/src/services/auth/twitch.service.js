import { conf } from "../../configs/env.js";
import { AppError } from "../../utils/AppError.js";
import logger from "../../utils/logger.js";

/**
 * Returns Twitch OAuth 2.0 authorization URL
 */
export function getTwitchAuthURL(context = { type: "dev" }, customState) {
  let state = customState || "dev";
  if (!customState) {
    if (context.type === "sdk" && context.sdk_request)
      state = `sdk:${context.sdk_request}`;
    if (context.type === "cli") state = "cli";
  }

  const params = new URLSearchParams({
    client_id: conf.TWITCH_CLIENT_ID,
    redirect_uri: conf.TWITCH_REDIRECT_URI,
    response_type: "code",
    scope: "user:read:email openid",
    state,
  });

  return `https://id.twitch.tv/oauth2/authorize?${params.toString()}`;
}

/**
 * Exchanges authorization code for access token and fetches user info
 */
export async function getTwitchUser(code) {
  if (!code) throw new AppError("No code provided from Twitch callback", 400);

  let tokenData;
  try {
    const tokenRes = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: conf.TWITCH_CLIENT_ID,
        client_secret: conf.TWITCH_CLIENT_SECRET,
        code,
        grant_type: "authorization_code",
        redirect_uri: conf.TWITCH_REDIRECT_URI,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      logger.error("[Twitch OAuth] Token exchange failed:", tokenData);
      throw new AppError("Twitch token exchange failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[Twitch OAuth] Token exchange failed:", err.message);
    throw new AppError("Twitch token exchange failed", 502);
  }

  let userPayload;
  try {
    const userRes = await fetch("https://api.twitch.tv/helix/users", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        "Client-Id": conf.TWITCH_CLIENT_ID,
      },
      signal: AbortSignal.timeout(10_000),
    });
    userPayload = await userRes.json().catch(() => ({}));
    if (!userRes.ok) {
      logger.error("[Twitch OAuth] Userinfo fetch failed:", userPayload);
      throw new AppError("Twitch user info fetch failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[Twitch OAuth] Userinfo fetch failed:", err.message);
    throw new AppError("Twitch user info fetch failed", 502);
  }

  const userData = userPayload?.data?.[0];
  if (!userData) {
    throw new AppError("Twitch user data not found", 502);
  }

  return {
    sub: userData.id,
    email: userData.email,
    name: userData.display_name,
    picture: userData.profile_image_url,
    username: userData.login,
  };
}
