import { conf } from "../../configs/env.js";

/**
 * Returns GitHub OAuth authorization URL
 * @param {object} context
 */
export function getGithubAuthURL(context = { type: "dev" }) {
  let state = "dev";
  if (context.type === "sdk" && context.sdk_request) {
    state = `sdk:${context.sdk_request}`;
  }
  if (context.type === "cli") state = "cli";

  const params = new URLSearchParams({
    client_id: conf.GITHUB_CLIENT_ID,
    redirect_uri: conf.GITHUB_REDIRECT_URI,
    scope: "read:user user:email",
    allow_signup: "true",
    state,
  });

  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

/**
 * Exchange code for access token and get user info
 */
export async function getGithubUser(code) {
  if (!code) throw new Error("No code provided from GitHub callback");

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: conf.GITHUB_CLIENT_ID,
        client_secret: conf.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: conf.GITHUB_REDIRECT_URI,
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(
        tokenData.error_description || "Failed to get access token from GitHub",
      );
    }

    const { access_token } = tokenData;
    const headers = {
      Authorization: `token ${access_token}`,
      "User-Agent": "AuthSphere",
      Accept: "application/json",
    };

    const userRes = await fetch("https://api.github.com/user", { headers });
    const userData = await userRes.json();
    if (!userRes.ok) {
      throw new Error(userData.message || "Failed to fetch GitHub user");
    }

    const emailsRes = await fetch("https://api.github.com/user/emails", {
      headers,
    });
    const emailsData = await emailsRes.json();
    const primaryEmail = Array.isArray(emailsData)
      ? emailsData.find((e) => e.primary)?.email
      : undefined;

    return {
      id: userData.id,
      login: userData.login,
      name: userData.name,
      email: primaryEmail,
      avatar: userData.avatar_url,
    };
  } catch (err) {
    console.error("GitHub OAuth error:", err.message || err);
    throw new Error("GitHub OAuth failed");
  }
}
