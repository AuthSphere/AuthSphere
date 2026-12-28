import { conf } from "../../configs/env.js";
import { AppError } from "../../utils/AppError.js";
import logger from "../../utils/logger.js";

/**
 * Returns Bitbucket OAuth 2.0 authorization URL
 */
export function getBitbucketAuthURL(context = { type: "dev" }, customState) {
  let state = customState || "dev";
  if (!customState) {
    if (context.type === "sdk" && context.sdk_request)
      state = `sdk:${context.sdk_request}`;
    if (context.type === "cli") state = "cli";
  }

  const params = new URLSearchParams({
    client_id: conf.BITBUCKET_CLIENT_ID,
    redirect_uri: conf.BITBUCKET_REDIRECT_URI,
    response_type: "code",
    state,
  });

  return `https://bitbucket.org/site/oauth2/authorize?${params.toString()}`;
}

/**
 * Exchanges authorization code for access token and fetches user info
 */
export async function getBitbucketUser(code) {
  if (!code)
    throw new AppError("No code provided from Bitbucket callback", 400);

  const auth = Buffer.from(
    `${conf.BITBUCKET_CLIENT_ID}:${conf.BITBUCKET_CLIENT_SECRET}`,
  ).toString("base64");

  let tokenData;
  try {
    const tokenRes = await fetch(
      "https://bitbucket.org/site/oauth2/access_token",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      logger.error("[Bitbucket OAuth] Token exchange failed:", tokenData);
      throw new AppError("Bitbucket token exchange failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[Bitbucket OAuth] Token exchange failed:", err.message);
    throw new AppError("Bitbucket token exchange failed", 502);
  }

  const headers = { Authorization: `Bearer ${tokenData.access_token}` };

  let userData;
  try {
    const userRes = await fetch("https://api.bitbucket.org/2.0/user", {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
    userData = await userRes.json().catch(() => ({}));
    if (!userRes.ok) {
      logger.error("[Bitbucket OAuth] User fetch failed:", userData);
      throw new AppError("Bitbucket user info fetch failed", 502);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error("[Bitbucket OAuth] User fetch failed:", err.message);
    throw new AppError("Bitbucket user info fetch failed", 502);
  }

  let primaryEmail;
  let emailVerified = false;
  try {
    const emailRes = await fetch("https://api.bitbucket.org/2.0/user/emails", {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
    if (emailRes.ok) {
      const emailData = await emailRes.json().catch(() => ({}));
      const values = Array.isArray(emailData?.values) ? emailData.values : [];
      const primary = values.find((e) => e.is_primary) || values[0];
      primaryEmail = primary?.email;
      emailVerified = Boolean(primary?.is_confirmed);
    }
  } catch (err) {
    logger.warn(
      "[Bitbucket OAuth] Email fetch failed, continuing without email:",
      err.message,
    );
  }

  return {
    sub: userData.uuid,
    email: primaryEmail,
    emailVerified,
    name: userData.display_name,
    picture: userData.links?.avatar?.href,
    username: userData.username,
  };
}
