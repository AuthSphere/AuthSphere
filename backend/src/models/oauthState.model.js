import mongoose from "mongoose";
import { createScopedModel } from "../database/scopedModel.js";

const oauthStateSchema = new mongoose.Schema(
  {
    nonce: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["dev", "sdk", "cli"],
      default: "dev",
    },
    sdkRequest: {
      type: String,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  { timestamps: true },
);

const OAuthState = createScopedModel("OAuthState", oauthStateSchema);
export default OAuthState;
