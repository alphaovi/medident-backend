import { Schema, model } from "mongoose";
import { IRecurringLiabilityDocument } from "./recurringLiability.interface.js";

const recurringLiabilitySchema = new Schema<IRecurringLiabilityDocument>(
  {
    title: {
      type: String,
      required: [true, "Recurring bill title is required"],
      trim: true,
    },
    liabilityGroup: {
      type: Schema.Types.ObjectId,
      ref: "LiabilityGroup",
      required: true,
    },
    liabilitySubgroup: {
      type: Schema.Types.ObjectId,
      ref: "LiabilitySubgroup",
      required: true,
    },
    liabilitySource: {
      type: Schema.Types.ObjectId,
      ref: "LiabilitySource",
      required: [true, "Liability source is required"],
      index: true,
    },
    sourceDetails: {
      type: String,
      required: [true, "Provider / recipient name is required"],
      trim: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    expenseGroup: {
      type: Schema.Types.ObjectId,
      ref: "ExpenseGroup",
      default: null,
    },
    expenseType: {
      type: Schema.Types.ObjectId,
      ref: "ExpenseType",
      default: null,
    },
    defaultAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    billingDayOfMonth: {
      type: Number,
      required: true,
      min: 1,
      max: 28,
      default: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastGeneratedMonth: {
      type: String,
      default: "",
      trim: true,
    },
    note: {
      type: String,
      default: "",
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const RecurringLiability = model<IRecurringLiabilityDocument>(
  "RecurringLiability",
  recurringLiabilitySchema
);