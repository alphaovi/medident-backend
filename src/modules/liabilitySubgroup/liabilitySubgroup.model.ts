import { Schema, model } from "mongoose";
import { ILiabilitySubgroupDocument } from "./liabilitySubgroup.interface.js";

const liabilitySubgroupSchema = new Schema<ILiabilitySubgroupDocument>(
  {
    groupId: {
      type: Schema.Types.ObjectId,
      ref: "LiabilityGroup",
      required: [true, "Liability group ID is required"],
    },
    subGroupName: {
      type: String,
      required: [true, "Liability sub-group name is required"],
      trim: true,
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

liabilitySubgroupSchema.index({ groupId: 1, subGroupName: 1 }, { unique: true });

export const LiabilitySubgroup = model<ILiabilitySubgroupDocument>(
  "LiabilitySubgroup",
  liabilitySubgroupSchema
);