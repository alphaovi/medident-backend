import { Schema, model } from "mongoose";
import { ILiabilityGroupDocument } from "./liabilityGroup.interface.js";

const liabilityGroupSchema = new Schema<ILiabilityGroupDocument>(
  {
    groupName: {
      type: String,
      required: [true, "Liability group name is required"],
      trim: true,
      unique: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const LiabilityGroup = model<ILiabilityGroupDocument>(
  "LiabilityGroup",
  liabilityGroupSchema
);