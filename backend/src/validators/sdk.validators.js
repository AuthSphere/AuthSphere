import { z } from "zod";

const objectIdRegex = /^[a-f\d]{24}$/i;

export const SUPPORTED_PROVIDERS = [
  "local",
  "google",
  "github",
  "discord",
  "linkedin",
  "gitlab",
  "twitch",
  "bitbucket",
  "microsoft",
];

const providerSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((val) => SUPPORTED_PROVIDERS.includes(val), {
    message: `Unsupported provider. Must be one of: ${SUPPORTED_PROVIDERS.join(", ")}`,
  });

const httpUrlSchema = z
  .string()
  .url("Invalid redirect_uri format")
  .refine((val) => {
    try {
      const u = new URL(val);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  }, "redirect_uri must use http or https");

export const sdkAuthorizeSchema = z.object({
  query: z.object({
    public_key: z.string().min(1, "public_key is required"),
    project_id: z.string().regex(objectIdRegex, "Invalid project_id"),
    redirect_uri: httpUrlSchema,
    provider: providerSchema,
    response_type: z.literal("code", {
      error: "response_type must be 'code'",
    }),
    code_challenge: z.string().min(1, "code_challenge is required"),
    code_challenge_method: z.literal("S256", {
      error: "code_challenge_method must be 'S256'",
    }),
    state: z.string().min(1, "state is required"),
    json: z.string().optional(),
  }),
});

export const sdkTokenSchema = z.object({
  body: z
    .object({
      code: z.string().min(1, "code is required"),
      public_key: z.string().min(1).optional(),
      client_id: z.string().min(1).optional(),
      code_verifier: z.string().min(1).optional(),
      redirect_uri: z.string().optional(),
    })
    .refine((data) => data.public_key || data.client_id, {
      message: "Either public_key or client_id is required",
      path: ["public_key"],
    }),
});

export const sdkRefreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, "refreshToken is required"),
    publicKey: z.string().optional(),
  }),
});

export const sdkRegisterLocalSchema = z.object({
  body: z
    .object({
      email: z.string().trim().toLowerCase().email("Invalid email address"),
      password: z.string().min(6, "Password must be at least 6 characters"),
      username: z.string().trim().min(2, "Username is too short"),
      public_key: z.string().min(1).optional(),
      publicKey: z.string().min(1).optional(),
      projectId: z.string().regex(objectIdRegex, "Invalid projectId"),
      sdk_request: z.string().nullable().optional(),
    })
    .refine((data) => data.public_key || data.publicKey, {
      message: "Public key is required",
      path: ["public_key"],
    }),
});

export const sdkLoginLocalSchema = z.object({
  body: z
    .object({
      email: z.string().trim().toLowerCase().email("Invalid email address"),
      password: z.string().min(1, "Password is required"),
      public_key: z.string().min(1).optional(),
      publicKey: z.string().min(1).optional(),
      projectId: z.string().regex(objectIdRegex, "Invalid projectId"),
      sdk_request: z
        .string()
        .min(1, "sdk_request (requestId) is required for login flow"),
    })
    .refine((data) => data.public_key || data.publicKey, {
      message: "Public key is required",
      path: ["public_key"],
    }),
});

export const sdkVerifyOtpSchema = z.object({
  body: z
    .object({
      email: z.string().trim().toLowerCase().email("Invalid email address"),
      otp: z
        .union([z.string(), z.number()])
        .transform((v) => String(v).trim())
        .refine((v) => /^\d{6}$/.test(v), "OTP must be a 6-digit code"),
      public_key: z.string().min(1).optional(),
      publicKey: z.string().min(1).optional(),
      sdk_request: z.string().optional(),
    })
    .refine((data) => data.public_key || data.publicKey, {
      message: "Public key is required",
      path: ["public_key"],
    }),
});

export const sdkResendVerificationSchema = z.object({
  body: z
    .object({
      email: z.string().trim().toLowerCase().email("Invalid email address"),
      public_key: z.string().min(1).optional(),
      publicKey: z.string().min(1).optional(),
      sdk_request: z.string().min(1).nullable().optional(),
    })
    .refine((data) => data.public_key || data.publicKey, {
      message: "Public key is required",
      path: ["public_key"],
    }),
});

export const sdkLogoutSchema = z.object({
  body: z
    .object({
      refreshToken: z.string().min(1).optional(),
      public_key: z.string().min(1).optional(),
      publicKey: z.string().min(1).optional(),
    })
    .default({}),
});
