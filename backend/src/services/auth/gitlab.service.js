import { conf } from "../../configs/env.js";

/**
 * Returns GitLab OAuth 2.0 authorization URL
 */
export function getGitlabAuthURL(context = { type: "dev" }) {
  let state = "dev";
  if (context.type === "sdk" && context.sdk_request)
    state = `sdk:${context.sdk_request}`;
  if (context.type === "cli") state = "cli";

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
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description || "Failed to get access token from GitLab",
    );
  }

  const userRes = await fetch("https://gitlab.com/api/v4/user", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });

  const userData = await userRes.json();
  if (!userRes.ok) {
    throw new Error("Failed to fetch GitLab user");
  }

  return {
    sub: String(userData.id),
    email: userData.email,
    name: userData.name || userData.username,
    picture: userData.avatar_url,
    username: userData.username,
  };
}
