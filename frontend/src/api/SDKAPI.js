import axios from "axios";

const rawBaseUrl =
  import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1";
const cleanBaseUrl = rawBaseUrl.replace(/\/+$/, "");

// SDK endpoints authenticate via public key / tokens in the request body,
// not developer dashboard cookies — avoid withCredentials so CORS preflight works.
const sdkApi = axios.create({
  baseURL: cleanBaseUrl,
  withCredentials: false,
});

/**
 * SDK related API calls for end-users
 */

export const loginLocalSDK = async (payload) => {
  const { data } = await sdkApi.post("/sdk/login-local", payload);
  return data;
};

export const verifyOTPSDK = async (payload) => {
  const { data } = await sdkApi.post("/sdk/verify-otp", payload);
  return data;
};

export const resendVerificationSDK = async (payload) => {
  const { data } = await sdkApi.post("/sdk/resend-verification", payload);
  return data;
};
