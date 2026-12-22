import { Schema, model } from "mongoose";
import {
  IEquityInvestmentHistory,
  IShareholderEquityDocument,
  IShareTransferDocument,
} from "./equity.interface.js";

const investmentHistorySchema = new Schema<IEquityInvestmentHistory>(
  {
    date: { type: Date, default: Date.now },
    amount: { type: Number, required: true, min: 0 },
    depositToBank: {
      type: Schema.Types.ObjectId,
      ref: "BanksDetail",
      default: null,
    },
    note: { type: String, trim: true, default: "" },
  },
  { _id: true }
);

const shareholderEquitySchema = new Schema<IShareholderEquityDocument>(
  {
    shareholderName: {
      type: String,
      required: [true, "Shareholder name is required"],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      default: "",
    },
    nidOrRegNo: {
      type: String,
      trim: true,
      default: "",
    },
    equityAmount: {
      type: Number,
      required: [true, "Equity amount is required"],
      min: [0, "Equity amount cannot be negative"],
      default: 0,
    },
    sharePercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    joinDate: {
      type: Date,
      default: Date.now,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    investments: {
      type: [investmentHistorySchema],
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

const shareTransferSchema = new Schema<IShareTransferDocument>(
  {
    transferVoucherNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: "ShareholderEquity",
      required: true,
    },
    sellerName: {
      type: String,
      required: true,
      trim: true,
    },
    buyerId: {
      type: Schema.Types.ObjectId,
      ref: "ShareholderEquity",
      required: true,
    },
    buyerName: {
      type: String,
      required: true,
      trim: true,
    },
    transferredPercentage: {
      type: Number,
      required: true,
      min: [0.0001, "Transferred share percentage must be greater than 0"],
    },
    transferredEquityValue: {
      type: Number,
      required: true,
      min: 0,
    },
    salePrice: {
      type: Number,
      default: 0,
      min: 0,
    },
    sellerPrevPercentage: { type: Number, required: true },
    sellerNewPercentage: { type: Number, required: true },
    buyerPrevPercentage: { type: Number, required: true },
    buyerNewPercentage: { type: Number, required: true },
    notes: {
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

export const ShareholderEquity = model<IShareholderEquityDocument>(
  "ShareholderEquity",
  shareholderEquitySchema
);

export const ShareTransfer = model<IShareTransferDocument>(
  "ShareTransfer",
  shareTransferSchema
);