import mongoose from "mongoose";
import { createScopedModel } from "../database/scopedModel.js";

const notificationSchema = new mongoose.Schema(
  {
    developerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Developer",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ["info", "success", "warning", "error"],
      default: "info",
    },
    read: {
      type: Boolean,
      default: false,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  { timestamps: true },
);

notificationSchema.index({ developerId: 1, createdAt: -1 });

const Notification = createScopedModel("Notification", notificationSchema);
export default Notification;
