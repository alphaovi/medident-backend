import { Schema, model } from "mongoose";
import {
  IAddLiabilityDocument,
  ILiabilityInterestLog,
  ILiabilityPaymentLog,
} from "./addLiability.interface.js";

const liabilityInterestLogSchema = new Schema<ILiabilityInterestLog>(
  {
    date: {
      type: Date,
      default: Date.now,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, "Interest amount must be greater than 0"],
    },
    note: {
      type: String,
      trim: true,
      default: "",
    },
    addedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { _id: true }
);

const liabilityPaymentLogSchema = new Schema<ILiabilityPaymentLog>(
  {
    paidLiabilityId: {
      type: Schema.Types.ObjectId,
      ref: "PaidLiability",
      default: null,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    paidBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    paidFrom: {
      type: Schema.Types.ObjectId,
      ref: "BanksDetail",
      default: null,
    },
    principalPaid: {
      type: Number,
      default: 0,
    },
    interestPaid: {
      type: Number,
      default: 0,
    },
    amount: {
      type: Number,
      required: true,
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

const addLiabilitySchema = new Schema<IAddLiabilityDocument>(
  {
    voucherNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    liabilityGroup: {
      type: Schema.Types.ObjectId,
      ref: "LiabilityGroup",
      required: [true, "Liability group is required"],
    },
    liabilitySubgroup: {
      type: Schema.Types.ObjectId,
      ref: "LiabilitySubgroup",
      required: [true, "Liability sub-group is required"],
    },
    liabilityType: {
      type: String,
      enum: ["loan", "payable", "asset_due"],
      default: "loan",
      index: true,
    },
    liabilitySource: {
      type: Schema.Types.ObjectId,
      ref: "LiabilitySource",
      required: [true, "Liability source is required"],
      index: true,
    },
    sourceDetails: {
      type: String,
      required: [true, "Source details / purpose is required"],
      trim: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      index: true,
    },
    bankAccount: {
      type: Schema.Types.ObjectId,
      ref: "BanksDetail",
      default: null,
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
    assetRecordId: {
      type: Schema.Types.ObjectId,
      ref: "Assets",
      default: null,
      index: true,
    },
    recurringTemplateId: {
      type: Schema.Types.ObjectId,
      ref: "RecurringLiability",
      default: null,
      index: true,
    },
    billingMonth: {
      type: String,
      trim: true,
      default: "",
    },
    principalAmount: {
      type: Number,
      required: true,
      min: [0, "Amount cannot be negative"],
    },
    interestMode: {
      type: String,
      enum: ["none", "percentage", "fixed"],
      default: "none",
    },
    interestValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    interestAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalPayable: {
      type: Number,
      required: true,
      min: 0,
    },
    paidPrincipal: {
      type: Number,
      default: 0,
      min: 0,
    },
    paidInterest: {
      type: Number,
      default: 0,
      min: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    dueAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ["due", "partial", "paid"],
      default: "due",
      index: true,
    },
    note: {
      type: String,
      trim: true,
      default: "",
    },
    interestLogs: {
      type: [liabilityInterestLogSchema],
      default: [],
    },
    payments: {
      type: [liabilityPaymentLogSchema],
      default: [],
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

export const AddLiability = model<IAddLiabilityDocument>(
  "AddLiability",
  addLiabilitySchema
);