import dotenv from "dotenv";
import {
  getWorkerEnv,
  isCloudflareWorkerRuntime,
} from "../utils/workerContext.js";

dotenv.config();

const normalizeEnv = (val) => {
  if (val === undefined || val === null) return undefined;
  const s = String(val).trim();
  return s.replace(/^["'](.+)["']$/, "$1");
};

const isLoopbackUrl = (raw) => {
  try {
    const u = new URL(raw);
    return /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(u.hostname);
  } catch {
    return false;
  }
};

export const getEnv = (key) => {
  const workerEnv = getWorkerEnv();
  if (workerEnv && workerEnv[key] !== undefined) {
    return workerEnv[key];
  }
  return process.env[key];
};

const resolveOAuthRedirectUri = (confObj, key, provider) => {
  const explicit = normalizeEnv(getEnv(key)) || "";
  const base = confObj.baseUrl.replace(/\/+$/, "");
  const fallback = `${base}/auth/${provider}/callback`;
  if (!explicit) return fallback;
  if (
    confObj.isProduction &&
    base &&
    !isLoopbackUrl(base) &&
    isLoopbackUrl(explicit)
  ) {
    return fallback;
  }
  return explicit;
};

const _conf = {
  get nodeEnv() {
    const explicit = normalizeEnv(getEnv("NODE_ENV"));
    if (explicit) return explicit;
    return isCloudflareWorkerRuntime() ? "production" : "development";
  },
  get isProduction() {
    return this.nodeEnv === "production" || this.isVercel;
  },
  get isDevelopment() {
    return this.nodeEnv === "development";
  },
  get isVercel() {
    return Boolean(getEnv("VERCEL"));
  },
  get vercelRegion() {
    return normalizeEnv(getEnv("VERCEL_REGION")) || "";
  },
  get logLevel() {
    return normalizeEnv(getEnv("LOG_LEVEL")) || "info";
  },
  get enableSwagger() {
    return normalizeEnv(getEnv("ENABLE_SWAGGER")) === "true";
  },
  get port() {
    return Number(getEnv("PORT") || 8000);
  },
  get baseUrl() {
    return normalizeEnv(getEnv("BASE_URL")) || "http://localhost:8000";
  },
  get mongodbUri() {
    return normalizeEnv(getEnv("MONGODB_URI")) || "";
  },
  get corsOrigin() {
    return normalizeEnv(getEnv("CORS_ORIGIN")) || "*";
  },
  get accessTokenSecret() {
    return normalizeEnv(getEnv("ACCESS_TOKEN_SECRET")) || "";
  },
  get accessTokenExpiry() {
    return normalizeEnv(getEnv("ACCESS_TOKEN_EXPIRY")) || "1d";
  },
  get refreshTokenSecret() {
    return normalizeEnv(getEnv("REFRESH_TOKEN_SECRET")) || "";
  },
  get refreshTokenExpiry() {
    return normalizeEnv(getEnv("REFRESH_TOKEN_EXPIRY")) || "10d";
  },
  get sdkAccessTokenSecret() {
    return normalizeEnv(getEnv("SDK_ACCESS_TOKEN_SECRET")) || "";
  },
  // URLs
  get frontendUrl() {
    return normalizeEnv(getEnv("FRONTEND_URL")) || "http://localhost:5173";
  },
  get cliUrl() {
    return normalizeEnv(getEnv("CLI_URL")) || "http://localhost:5001";
  },

  // Google
  get GOOGLE_CLIENT_ID() {
    return normalizeEnv(getEnv("GOOGLE_CLIENT_ID")) || "";
  },
  get GOOGLE_CLIENT_SECRET() {
    return normalizeEnv(getEnv("GOOGLE_CLIENT_SECRET")) || "";
  },
  get GOOGLE_REDIRECT_URI() {
    return resolveOAuthRedirectUri(this, "GOOGLE_REDIRECT_URI", "google");
  },

  // GitHub
  get GITHUB_CLIENT_ID() {
    return normalizeEnv(getEnv("GITHUB_CLIENT_ID")) || "";
  },
  get GITHUB_CLIENT_SECRET() {
    return normalizeEnv(getEnv("GITHUB_CLIENT_SECRET")) || "";
  },
  get GITHUB_REDIRECT_URI() {
    return resolveOAuthRedirectUri(this, "GITHUB_REDIRECT_URI", "github");
  },

  // Discord
  get DISCORD_CLIENT_ID() {
    return normalizeEnv(getEnv("DISCORD_CLIENT_ID")) || "";
  },
  get DISCORD_CLIENT_SECRET() {
    return normalizeEnv(getEnv("DISCORD_CLIENT_SECRET")) || "";
  },
  get DISCORD_REDIRECT_URI() {
    return resolveOAuthRedirectUri(this, "DISCORD_REDIRECT_URI", "discord");
  },

  // LinkedIn
  get LINKEDIN_CLIENT_ID() {
    return normalizeEnv(getEnv("LINKEDIN_CLIENT_ID")) || "";
  },
  get LINKEDIN_CLIENT_SECRET() {
    return normalizeEnv(getEnv("LINKEDIN_CLIENT_SECRET")) || "";
  },
  get LINKEDIN_REDIRECT_URI() {
    return resolveOAuthRedirectUri(this, "LINKEDIN_REDIRECT_URI", "linkedin");
  },

  // GitLab
  get GITLAB_CLIENT_ID() {
    return normalizeEnv(getEnv("GITLAB_CLIENT_ID")) || "";
  },
  get GITLAB_CLIENT_SECRET() {
    return normalizeEnv(getEnv("GITLAB_CLIENT_SECRET")) || "";
  },
  get GITLAB_REDIRECT_URI() {
    return resolveOAuthRedirectUri(this, "GITLAB_REDIRECT_URI", "gitlab");
  },

  // Twitch
  get TWITCH_CLIENT_ID() {
    return normalizeEnv(getEnv("TWITCH_CLIENT_ID")) || "";
  },
  get TWITCH_CLIENT_SECRET() {
    return normalizeEnv(getEnv("TWITCH_CLIENT_SECRET")) || "";
  },
  get TWITCH_REDIRECT_URI() {
    return resolveOAuthRedirectUri(this, "TWITCH_REDIRECT_URI", "twitch");
  },

  // Bitbucket
  get BITBUCKET_CLIENT_ID() {
    return normalizeEnv(getEnv("BITBUCKET_CLIENT_ID")) || "";
  },
  get BITBUCKET_CLIENT_SECRET() {
    return normalizeEnv(getEnv("BITBUCKET_CLIENT_SECRET")) || "";
  },
  get BITBUCKET_REDIRECT_URI() {
    return resolveOAuthRedirectUri(this, "BITBUCKET_REDIRECT_URI", "bitbucket");
  },

  // Microsoft
  get MICROSOFT_CLIENT_ID() {
    return normalizeEnv(getEnv("MICROSOFT_CLIENT_ID")) || "";
  },
  get MICROSOFT_CLIENT_SECRET() {
    return normalizeEnv(getEnv("MICROSOFT_CLIENT_SECRET")) || "";
  },
  get MICROSOFT_REDIRECT_URI() {
    return resolveOAuthRedirectUri(this, "MICROSOFT_REDIRECT_URI", "microsoft");
  },

  // Email Settings (Cloudflare Email Service / Resend HTTP / SMTP)
  get emailFrom() {
    return normalizeEnv(getEnv("EMAIL_FROM")) || "";
  },
  get resendApiKey() {
    return normalizeEnv(getEnv("RESEND_API_KEY")) || "";
  },
  get smtpHost() {
    return normalizeEnv(getEnv("SMTP_HOST")) || "";
  },
  get smtpPort() {
    return Number(getEnv("SMTP_PORT") || 587);
  },
  get smtpUser() {
    return normalizeEnv(getEnv("SMTP_USER")) || "";
  },
  get smtpPass() {
    return normalizeEnv(getEnv("SMTP_PASS")) || "";
  },
};

export const conf = Object.freeze(_conf);

export const validateEnv = (options = {}) => {
  checkRequiredEnvVars(options);
};

export const checkRequiredEnvVars = ({ throwOnError = false } = {}) => {
  const requiredEnvVars = [
    "MONGODB_URI",
    "ACCESS_TOKEN_SECRET",
    "REFRESH_TOKEN_SECRET",
  ];
  const missingVars = requiredEnvVars.filter(
    (key) => !normalizeEnv(getEnv(key)),
  );
  if (missingVars.length > 0) {
    const message = `Missing required environment variables: ${missingVars.join(", ")}`;
    if (isCloudflareWorkerRuntime() || throwOnError) {
      throw new Error(message);
    }
    console.error(`❌ ${message}`);
    process.exit(1);
  }
};
