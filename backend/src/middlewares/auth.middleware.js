import jwt from "jsonwebtoken";
import { conf } from "../configs/env.js";
import Developer from "../models/developer.model.js";
import DeveloperSession from "../models/developerSession.model.js";
import { generateAccessToken } from "../utils/jwt.js";
import { hashToken, parseExpiryToMs } from "../utils/security.js";
import logger from "../utils/logger.js";

export const verifyJWT = async (req, res, next) => {
  try {
    const authHeader = req.header("Authorization");
    const bearerToken =
      authHeader && /^Bearer\s+/i.test(authHeader)
        ? authHeader.replace(/^Bearer\s+/i, "").trim()
        : null;
    const token = req.cookies?.accessToken || bearerToken;

    if (!token) {
      return res.status(401).json({ message: "No token provided" });
    }

    const decoded = jwt.verify(token, conf.accessTokenSecret);

    const developer = await Developer.findById(decoded?._id).select(
      "-password -refreshToken",
    );

    if (!developer) {
      return res
        .status(401)
        .json({ message: "User not found or token invalid" });
    }

    req.developer = developer;
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      const refreshToken = req.cookies?.refreshToken;

      if (!refreshToken) {
        return res
          .status(401)
          .json({ message: "Token expired, please login again" });
      }

      try {
        const decodedRefresh = jwt.verify(
          refreshToken,
          conf.refreshTokenSecret,
        );
        const hashedRefresh = hashToken(refreshToken);

        const activeSession = await DeveloperSession.findOne({
          developer: decodedRefresh._id,
          refreshToken: hashedRefresh,
          isValid: true,
          expiresAt: { $gt: new Date() },
        });

        if (!activeSession) {
          return res
            .status(401)
            .json({ message: "Session revoked or expired" });
        }

        const developer = await Developer.findById(decodedRefresh._id).select(
          "-password -refreshToken",
        );

        if (!developer) {
          return res.status(401).json({ message: "Invalid refresh token" });
        }

        const newAccessToken = generateAccessToken(developer._id);
        const isProd =
          process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);

        const cookieOptions = {
          httpOnly: true,
          secure: isProd,
          sameSite: isProd ? "none" : "lax",
          maxAge: parseExpiryToMs(conf.accessTokenExpiry, 24 * 60 * 60 * 1000),
        };

        res.cookie("accessToken", newAccessToken, cookieOptions);

        req.developer = developer;
        return next();
      } catch (refreshError) {
        logger.error("Refresh Token Error:", { error: refreshError.message });
        return res
          .status(401)
          .json({ message: "Session expired, please login again" });
      }
    }

    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ message: "Invalid token" });
    }

    logger.error("JWT Error:", { error: error.message });
    return res.status(401).json({ message: "Authentication failed" });
  }
};
