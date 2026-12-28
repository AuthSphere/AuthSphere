import { conf } from "../../configs/env.js";
import { AppError } from "../../utils/AppError.js";
import logger from "../../utils/logger.js";

export function getDiscordAuthURL(context = { type: "dev" }, customState) {
  let state = customState || "dev";
  if (!customState) {
    if (context.type === "sdk" && context.sdk_request) {
      state = `sdk:${context.sdk_request}`;
    }
    if (context.type === "cli") state = "cli";
  }

  const params = new URLSearchParams({
    client_id: conf.DISCORD_CLIENT_ID,
    redirect_uri: conf.DISCORD_REDIRECT_URI,
    response_type: "code",
    scope: "identify email",
    prompt: "consent",
    state,
  });
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

export async function getDiscordUser(code) {
  if (!code) throw new AppError("No code provided from Discord callback", 400);

  let tokenData;
  try {
    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: conf.DISCORD_CLIENT_ID,
        client_secret: conf.DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code,
        redirect_uri: conf.DISCORD_REDIRECT_URI,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      logger.error("[Discord OAuth] Token exchange failed:", tokenData);
      throw new AppError("Discord token exchange failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[Discord OAuth] Token exchange failed:", err.message);
    throw new AppError("Discord token exchange failed", 502);
  }

  let userData;
  try {
    const userRes = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    userData = await userRes.json().catch(() => ({}));
    if (!userRes.ok) {
      logger.error("[Discord OAuth] Userinfo fetch failed:", userData);
      throw new AppError("Discord user info fetch failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[Discord OAuth] Userinfo fetch failed:", err.message);
    throw new AppError("Discord user info fetch failed", 502);
  }

  return {
    id: userData.id,
    username: userData.username,
    email: userData.email,
    emailVerified: Boolean(userData.verified),
    avatar: userData.avatar
      ? `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.png`
      : null,
  };
}
