import { conf } from "../../configs/env.js";

/**
 * Returns Bitbucket OAuth 2.0 authorization URL
 */
export function getBitbucketAuthURL(context = { type: "dev" }) {
  let state = "dev";
  if (context.type === "sdk" && context.sdk_request)
    state = `sdk:${context.sdk_request}`;
  if (context.type === "cli") state = "cli";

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
  const auth = Buffer.from(
    `${conf.BITBUCKET_CLIENT_ID}:${conf.BITBUCKET_CLIENT_SECRET}`,
  ).toString("base64");

  const tokenRes = await fetch("https://bitbucket.org/site/oauth2/access_token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description || "Failed to get access token from Bitbucket",
    );
  }

  const headers = { Authorization: `Bearer ${tokenData.access_token}` };

  const userRes = await fetch("https://api.bitbucket.org/2.0/user", { headers });
  const userData = await userRes.json();
  if (!userRes.ok) {
    throw new Error("Failed to fetch Bitbucket user");
  }

  const emailRes = await fetch("https://api.bitbucket.org/2.0/user/emails", {
    headers,
  });
  const emailData = await emailRes.json();
  const values = Array.isArray(emailData?.values) ? emailData.values : [];
  const primaryEmail =
    values.find((e) => e.is_primary)?.email || values[0]?.email;

  return {
    sub: userData.uuid,
    email: primaryEmail,
    name: userData.display_name,
    picture: userData.links?.avatar?.href,
    username: userData.username,
  };
}
