import nodemailer from "nodemailer";
import { conf } from "../../configs/env.js";
import logger from "../../utils/logger.js";
import {
  escapeHtml,
  sanitizeEmailHtml,
  sanitizeHeaderText,
  sanitizeHexColor,
  sanitizeHttpUrl,
} from "../../utils/security.js";
import {
  getWorkerEnv,
  isCloudflareWorkerRuntime,
} from "../../utils/workerContext.js";

let transporterInstance = null;
let transporterKey = null;

const getSmtpTransporter = () => {
  const host = conf.smtpHost;
  const port = Number(conf.smtpPort || 587);
  const user = conf.smtpUser;
  const pass = conf.smtpPass;

  if (!host || !user || !pass) {
    return null;
  }

  const key = `${host}:${port}:${user}`;
  if (!transporterInstance || transporterKey !== key) {
    transporterKey = key;
    transporterInstance = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }
  return transporterInstance;
};

export const buildVerificationEmailContent = (
  otp,
  projectName,
  customization = {},
  metadata = {},
) => {
  const {
    logoUrl = "",
    primaryColor = "#4f46e5",
    subjectLine = `Verify your identity – ${projectName}`,
    footerText = "Secure Identity for Developers",
    companyAddress = "",
    supportUrl = "",
    privacyUrl = "",
    securityUrl = "",
    customBody = `We received a request to access your <strong>${projectName}</strong> account. To continue, please confirm your identity using the verification code below.`,
    showMetadata = true,
  } = customization;

  const {
    ip = "Unknown",
    userAgent = "Unknown Device",
    location = "Unknown Location",
    requestId = "N/A",
  } = metadata;

  const safeProjectName = escapeHtml(projectName);
  const safeLogoUrl = sanitizeHttpUrl(logoUrl);
  const safePrimaryColor = sanitizeHexColor(primaryColor, "#4f46e5");
  const safeSubject =
    sanitizeHeaderText(subjectLine) || "Your Verification Code";
  const safeSubjectHtml = escapeHtml(safeSubject);
  const safeFooterText = escapeHtml(footerText);
  const safeCompanyAddress = escapeHtml(companyAddress);
  const safeSupportUrl = sanitizeHttpUrl(supportUrl);
  const safePrivacyUrl = sanitizeHttpUrl(privacyUrl);
  const safeSecurityUrl = sanitizeHttpUrl(securityUrl);
  const safeCustomBody = sanitizeEmailHtml(customBody);
  const safeOtp = escapeHtml(otp);
  const safeIp = escapeHtml(ip);
  const safeUserAgent = escapeHtml(userAgent);
  const safeLocation = escapeHtml(location);
  const safeRequestId = escapeHtml(requestId);
  const safeFromName = sanitizeHeaderText(projectName) || "AuthSphere";
  const timestamp = escapeHtml(new Date().toUTCString());

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeSubjectHtml}</title>

<style>
body { margin: 0; padding: 0; background-color: #f8fafc; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; }
img { max-width: 100%; display: block; }
a { color: ${safePrimaryColor}; text-decoration: none; }
.wrapper { width: 100%; padding: 48px 0; background-color: #f8fafc; }
.container { max-width: 600px; width: 100%; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
.header { padding: 32px 40px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #f1f5f9; }
.header-left { display: flex; align-items: center; gap: 14px; }
.logo { height: 32px; width: auto; }
.project-name { font-size: 18px; font-weight: 700; color: #0f172a; }
.security-badge { background-color: #ecfdf5; color: #059669; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; letter-spacing: 0.05em; text-transform: uppercase; white-space: nowrap; }
.main { padding: 40px 40px; }
.h1 { font-size: 24px; font-weight: 800; margin: 0 0 16px; color: #0f172a; }
.text { font-size: 16px; color: #64748b; line-height: 1.6; margin: 0; }
.otp-section { margin: 40px 0; padding: 32px; background-color: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 12px; text-align: center; }
.otp { font-family: "JetBrains Mono", monospace; font-size: 42px; font-weight: 800; letter-spacing: 6px; color: ${safePrimaryColor}; }
.otp-label { margin-top: 12px; font-size: 11px; font-weight: 600; letter-spacing: 0.04em; color: #94a3b8; text-transform: uppercase; }
.otp-info { margin-top: 16px; font-size: 13px; color: #64748b; line-height: 1.5; }
.info-grid { margin-top: 40px; padding-top: 32px; border-top: 1px solid #f1f5f9; font-size: 13px; color: #64748b; }
.info-row { display: flex; justify-content: space-between; margin-bottom: 8px; }
.info-label { font-weight: 500; color: #94a3b8; }
.info-val { font-family: "JetBrains Mono", monospace; color: #334155; }
.security-box { margin-top: 32px; padding: 20px; background-color: #fffbeb; border: 1px solid #fef3c7; border-radius: 8px; font-size: 13px; color: #b45309; }
.security-title { font-weight: 700; color: #92400e; margin-bottom: 8px; display: block; }
.footer { padding: 32px 40px; background-color: #f9fafb; border-top: 1px solid #f1f5f9; text-align: center; }
.footer-links { margin-bottom: 16px; }
.footer-links a { margin: 0 8px; font-size: 13px; font-weight: 500; color: #64748b; }
.legal-text { font-size: 12px; color: #94a3b8; line-height: 1.5; margin-top: 12px; }
.powered { margin-top: 24px; font-size: 11px; color: #cbd5e1; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; }
@media (max-width: 600px) {
    .container { border-radius: 0; border: none; }
    .header, .main, .footer { padding: 24px; }
    .header { flex-direction: column; gap: 16px; text-align: center; }
    .otp { font-size: 32px; }
}
</style>
</head>
<body>
<div class="wrapper">
<div class="container">
<div class="header">
    <div class="header-left">
        ${safeLogoUrl ? `<img src="${escapeHtml(safeLogoUrl)}" class="logo" alt="${safeProjectName}" />` : ``}
        <span class="project-name">${safeProjectName}</span>
    </div>
    <div class="security-badge">Secure Auth</div>
</div>
<div class="main">
<h1 class="h1">Verify your identity</h1>
<p class="text">${safeCustomBody}</p>
<div class="otp-section">
    <div class="otp">${safeOtp}</div>
    <div class="otp-label">Verification Code</div>
    <div class="otp-info">Valid for 10 minutes.<br>Do not share this code with anyone.</div>
</div>
${
  showMetadata
    ? `
<div class="info-grid">
    <div class="info-row"><span class="info-label">Time</span> <span class="info-val">${timestamp}</span></div>
    <div class="info-row"><span class="info-label">Device</span> <span class="info-val">${safeUserAgent}</span></div>
    <div class="info-row"><span class="info-label">IP Address</span> <span class="info-val">${safeIp}</span></div>
    <div class="info-row"><span class="info-label">Location</span> <span class="info-val">${safeLocation}</span></div>
    <div class="info-row"><span class="info-label">Ref ID</span> <span class="info-val">${safeRequestId}</span></div>
</div>
`
    : ``
}
<div class="security-box">
    <span class="security-title">Security Notice</span>
    If you did not request this verification, your password may be compromised. Please secure your account immediately or contact support.
</div>
</div>
<div class="footer">
<div class="footer-links">
    ${safeSupportUrl ? `<a href="${escapeHtml(safeSupportUrl)}">Support</a>` : ""}
    ${safePrivacyUrl ? `<a href="${escapeHtml(safePrivacyUrl)}">Privacy</a>` : ""}
    ${safeSecurityUrl ? `<a href="${escapeHtml(safeSecurityUrl)}">Security</a>` : ""}
</div>
<p class="legal-text">© ${new Date().getFullYear()} ${safeProjectName}. All rights reserved.<br />${safeCompanyAddress}</p>
<p class="legal-text">${safeFooterText}</p>
<div class="powered">Powered by AuthSphere</div>
</div>
</div>
</div>
</body>
</html>`;

  const textLines = [
    `${projectName} - Verification Code`,
    "",
    `Your verification code is: ${otp}`,
    "This code is valid for 10 minutes. Do not share it with anyone.",
    ...(showMetadata
      ? [
          "",
          `Time: ${new Date().toUTCString()}`,
          `IP Address: ${ip}`,
          `Device: ${userAgent}`,
          `Location: ${location}`,
          `Ref ID: ${requestId}`,
        ]
      : []),
  ];

  return {
    subject: safeSubject,
    fromName: safeFromName,
    html,
    text: textLines.join("\n"),
  };
};

export const sendVerificationOTP = async (
  email,
  otp,
  projectName,
  customization = {},
  metadata = {},
) => {
  const { subject, fromName, html, text } = buildVerificationEmailContent(
    otp,
    projectName,
    customization,
    metadata,
  );

  const workerEnv = getWorkerEnv();
  const senderAddress = conf.emailFrom || conf.smtpUser;

  // 1. Prefer Cloudflare Email Service binding on Workers when configured
  if (workerEnv?.EMAIL && typeof workerEnv.EMAIL.send === "function") {
    if (!senderAddress) {
      throw new Error(
        "EMAIL_FROM must be configured when using the Cloudflare Email binding",
      );
    }
    const result = await workerEnv.EMAIL.send({
      to: email,
      from: { email: senderAddress, name: fromName },
      subject,
      html,
      text,
    });
    logger.info("Verification email sent via Cloudflare Email Service", {
      messageId: result?.messageId,
    });
    return {
      messageId: result?.messageId || null,
      provider: "cloudflare-email",
    };
  }

  // 2. HTTP Email API (Resend) — works natively on Cloudflare Workers & Node.js
  if (conf.resendApiKey) {
    const fromHeader = conf.emailFrom
      ? `"${fromName}" <${conf.emailFrom}>`
      : `"${fromName}" <onboarding@resend.dev>`;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${conf.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromHeader,
        to: [email],
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.message || `Resend API failed with HTTP ${res.status}`;
      logger.error("Verification email failed via Resend", { error: msg });
      throw new Error(msg);
    }

    logger.info("Verification email sent via Resend", { messageId: data?.id });
    return { messageId: data?.id || null, provider: "resend" };
  }

  // 3. Nodemailer SMTP fallback (Node.js / self-hosted)
  const transporter = getSmtpTransporter();
  if (!transporter) {
    const hint = isCloudflareWorkerRuntime()
      ? "Configure RESEND_API_KEY (recommended for Workers) or Cloudflare EMAIL binding with EMAIL_FROM."
      : "Configure SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY.";
    throw new Error(`Email sending is not configured. ${hint}`);
  }

  try {
    const info = await transporter.sendMail({
      from: `"${fromName}" <${senderAddress}>`,
      to: email,
      subject,
      html,
      text,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info) || null;
    logger.info("Verification email sent via SMTP", {
      messageId: info.messageId,
      ...(previewUrl ? { previewUrl } : {}),
    });

    return {
      messageId: info.messageId,
      previewUrl,
      provider: "smtp",
    };
  } catch (error) {
    logger.error("Error sending verification email via SMTP", {
      error: error.message,
    });
    if (isCloudflareWorkerRuntime()) {
      throw new Error(
        `SMTP delivery failed in Cloudflare Workers (${error.message}). Configure RESEND_API_KEY or Cloudflare EMAIL binding.`,
      );
    }
    throw error;
  }
};
