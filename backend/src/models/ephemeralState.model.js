import mongoose from "mongoose";
import { createScopedModel } from "../database/scopedModel.js";

const ephemeralStateSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    value: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  { timestamps: true },
);

const EphemeralState = createScopedModel(
  "EphemeralState",
  ephemeralStateSchema,
);
export default EphemeralState;
