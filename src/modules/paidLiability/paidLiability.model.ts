import { Schema, model } from "mongoose";
import {
  IPaidLiabilityDocument,
  IPaidLiabilityItem,
} from "./paidLiability.interface.js";

const paidLiabilityItemSchema = new Schema<IPaidLiabilityItem>(
  {
    liabilityId: {
      type: Schema.Types.ObjectId,
      ref: "AddLiability",
      required: [true, "Liability ID is required"],
    },
    principalPaid: {
      type: Number,
      required: true,
      min: 0,
    },
    interestPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalPaid: {
      type: Number,
      required: true,
      min: 0.01,
    },
    expenseId: {
      type: Schema.Types.ObjectId,
      ref: "Expense",
      default: null,
    },
    note: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { _id: true }
);

const paidLiabilitySchema = new Schema<IPaidLiabilityDocument>(
  {
    paymentVoucherNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    paymentDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    paidBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User (paidBy) is required"],
      index: true,
    },
    paidFrom: {
      type: Schema.Types.ObjectId,
      ref: "BanksDetail",
      required: [true, "Bank/Cash account (paidFrom) is required"],
      index: true,
    },
    items: {
      type: [paidLiabilityItemSchema],
      validate: {
        validator: (val: IPaidLiabilityItem[]) =>
          Array.isArray(val) && val.length > 0,
        message: "At least one liability item is required for payment",
      },
    },
    totalPrincipalPaid: {
      type: Number,
      default: 0,
    },
    totalInterestPaid: {
      type: Number,
      default: 0,
    },
    grandTotalPaid: {
      type: Number,
      required: true,
      min: 0.01,
    },
    receiptUrl: {
      type: String,
      trim: true,
      default: "",
    },
    note: {
      type: String,
      trim: true,
      default: "",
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

export const PaidLiability = model<IPaidLiabilityDocument>(
  "PaidLiability",
  paidLiabilitySchema
);