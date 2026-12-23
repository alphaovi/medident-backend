import { Schema, model } from "mongoose";
import { IBanksDetail, IBankTransaction } from "./banksDetail.interface.js";

const bankTransactionSchema = new Schema<IBankTransaction>(
  {
    bankAccount: {
      type: Schema.Types.ObjectId,
      ref: "BanksDetail",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "deposit",
        "transfer_in",
        "transfer_out",
        "expense",
        "expense_refund",
        "asset_purchase",
        "asset_sell",
        "asset_liability_paid",
        "asset_liability_refund",
        "liability_in",
        "liability_paid",
        "equity_in",
        "equity_out",
        "loan",
        "loan_repayment",
      ],
      required: true,
    },
    direction: {
      type: String,
      enum: ["in", "out"],
      required: true,
    },
    amount: { type: Number, required: true },
    date: { type: Date, default: Date.now, index: true },
    fromAccount: {
      type: Schema.Types.ObjectId,
      ref: "BanksDetail",
      default: null,
    },
    toAccount: {
      type: Schema.Types.ObjectId,
      ref: "BanksDetail",
      default: null,
    },
    referenceId: { type: Schema.Types.ObjectId, default: null },
    note: { type: String, default: "", trim: true },
  },
  {
    timestamps: true,
  }
);

// Fast query index for bank ledger / statement
bankTransactionSchema.index({ bankAccount: 1, date: -1, createdAt: -1 });

export const BankTransactionModel = model<IBankTransaction>(
  "BankTransaction",
  bankTransactionSchema
);

const banksDetailSchema = new Schema<IBanksDetail>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    bankName: { type: String, required: true, trim: true },
    accountNo: {
      type: String,
      default: "",
      trim: true,
      required: function (this: IBanksDetail) {
        return this.bankName?.trim().toLowerCase() !== "cash";
      },
    },
    accountName: { type: String, required: true, trim: true },
    branch: { type: String, default: "", trim: true },
    details: { type: String, default: "", trim: true },
    isActive: { type: Boolean, default: true },
    currentBalance: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  }
);

export const BanksDetailModel = model<IBanksDetail>(
  "BanksDetail",
  banksDetailSchema
);