import { Schema, model, Document } from "mongoose";

export interface ILiabilitySource extends Document {
  sourceName: string;
  description?: string;
  isActive: boolean;
}

const liabilitySourceSchema = new Schema<ILiabilitySource>(
  {
    sourceName: {
      type: String,
      required: [true, "Source name is required"],
      unique: true,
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

export const LiabilitySource = model<ILiabilitySource>(
  "LiabilitySource",
  liabilitySourceSchema
);