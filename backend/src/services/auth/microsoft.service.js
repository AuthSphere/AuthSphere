import { conf } from "../../configs/env.js";

/**
 * Returns Microsoft (Azure AD) OAuth 2.0 authorization URL
 */
export function getMicrosoftAuthURL(context = { type: "dev" }) {
  let state = "dev";
  if (context.type === "sdk" && context.sdk_request)
    state = `sdk:${context.sdk_request}`;
  if (context.type === "cli") state = "cli";

  const params = new URLSearchParams({
    client_id: conf.MICROSOFT_CLIENT_ID,
    redirect_uri: conf.MICROSOFT_REDIRECT_URI,
    response_type: "code",
    scope: "openid profile email User.Read",
    response_mode: "query",
    state,
  });

  // Using 'common' endpoint to support both personal and work accounts
  return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`;
}

/**
 * Exchanges authorization code for access token and fetches user info
 */
export async function getMicrosoftUser(code) {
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
    },
  );

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description ||
        "Failed to get access token from Microsoft",
    );
  }

  const userRes = await fetch("https://graph.microsoft.com/v1.0/me", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  const userData = await userRes.json();
  if (!userRes.ok) {
    throw new Error("Failed to fetch Microsoft user");
  }

  return {
    sub: userData.id,
    email: userData.mail || userData.userPrincipalName,
    name: userData.displayName,
    picture: null, // Microsoft Graph profile pictures require a separate binary stream request
    username: (userData.displayName || "").split(" ")[0].toLowerCase(),
  };
}
