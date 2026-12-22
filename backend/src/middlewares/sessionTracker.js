import DeveloperSession from "../models/developerSession.model.js";
import { hashToken } from "../utils/security.js";

/**
 * Middleware to update lastActive timestamp for the current session
 */
export const trackSessionActivity = async (req, res, next) => {
  try {
    if (req.developer && req.cookies.refreshToken) {
      const refreshTokenHash = hashToken(req.cookies.refreshToken);
      const developerId = req.developer._id;

      // Check if session exists
      const existingSession = await DeveloperSession.findOne({
        refreshToken: refreshTokenHash,
        developer: developerId,
        isValid: true,
      });

      if (existingSession) {
        existingSession.lastActive = new Date();
        await existingSession.save();
      }
    }
    next();
  } catch (error) {
    console.error("Session tracking error:", error);
    next();
  }
};
