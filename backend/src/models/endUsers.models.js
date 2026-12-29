import mongoose from "mongoose";
import { createScopedModel } from "../database/scopedModel.js";
import bcrypt from "bcryptjs"; // Recommended for hashing

const endUserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
    },
    username: {
      type: String,
      required: [true, "Username is required"],
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      trim: true,
      select: false,
    },
    role: {
      type: String,
      enum: ["user", "admin", "guest"],
      default: "user",
    },
    isVerified: { type: Boolean, default: false },
    verificationOTP: { type: String, select: false },
    verificationOTPExpiry: { type: Date, select: false },
    verificationOTPAttempts: { type: Number, default: 0, select: false },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    picture: { type: String, default: "" },
    provider: { type: String, default: "local" },
    providerId: { type: String },
    isBlocked: { type: Boolean, default: false },
  },
  { timestamps: true },
);

endUserSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

endUserSchema.index({ projectId: 1, email: 1 }, { unique: true });
endUserSchema.index({ projectId: 1, username: 1 }, { unique: true });
endUserSchema.index({ projectId: 1, createdAt: -1 });
endUserSchema.index({ projectId: 1, provider: 1 });

const EndUser = createScopedModel("EndUser", endUserSchema);
export default EndUser;
