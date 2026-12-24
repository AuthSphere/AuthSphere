import { conf } from "../../configs/env.js";

/**
 * Returns LinkedIn OAuth 2.0 authorization URL
 */
export function getLinkedinAuthURL(context = { type: "dev" }) {
  let state = "dev";
  if (context.type === "sdk" && context.sdk_request)
    state = `sdk:${context.sdk_request}`;
  if (context.type === "cli") state = "cli";

  const params = new URLSearchParams({
    client_id: conf.LINKEDIN_CLIENT_ID,
    redirect_uri: conf.LINKEDIN_REDIRECT_URI,
    response_type: "code",
    scope: "openid profile email", // Newer OpenID Connect scopes
    state,
  });

  return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`;
}

/**
 * Exchanges authorization code for access token and fetches user info
 */
export async function getLinkedinUser(code) {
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
    },
  );

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description || "Failed to get access token from LinkedIn",
    );
  }

  const userRes = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  const userData = await userRes.json();
  if (!userRes.ok) {
    throw new Error("Failed to fetch LinkedIn user");
  }

  return {
    sub: userData.sub,
    email: userData.email,
    name: userData.name,
    picture: userData.picture,
    username: userData.given_name || (userData.name || "").split(" ")[0],
  };
}
