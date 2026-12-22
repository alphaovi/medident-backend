import { Schema, model } from "mongoose";
import { ICashLiabilityDocument, TCashLiabilityPayment } from "./cashLiability.interface.js";

const cashPaymentSchema = new Schema<TCashLiabilityPayment>(
  {
    paymentVoucherNo: { type: String, required: true },
    date: { type: Date, required: true, default: Date.now },
    paidByUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
    bankAccount: { type: Schema.Types.ObjectId, ref: "BanksDetail", required: true },
    paidAmount: { type: Number, required: true, min: 0.0001 },
    note: { type: String, trim: true, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const cashLiabilitySchema = new Schema<ICashLiabilityDocument>(
  {
    voucherNo: { type: String, required: true, unique: true, trim: true },
    date: { type: Date, required: true, default: Date.now },
    liabilityGroup: { type: Schema.Types.ObjectId, ref: "LiabilityGroup", required: true },
    liabilitySubgroup: { type: Schema.Types.ObjectId, ref: "LiabilitySubgroup", required: true },
    depositUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
    depositBankAccount: { type: Schema.Types.ObjectId, ref: "BanksDetail", required: true },
    amount: { type: Number, required: true, min: 0.01 },
    interestMode: { type: String, enum: ["none", "percentage", "fixed"], default: "none" },
    interestValue: { type: Number, default: 0, min: 0 },
    interestAmount: { type: Number, default: 0, min: 0 },
    totalPayable: { type: Number, required: true, min: 0.01 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["due", "partial", "paid"], default: "due", index: true },
    notes: { type: String, trim: true, default: "" },
    payments: { type: [cashPaymentSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, versionKey: false }
);

export const CashLiability = model<ICashLiabilityDocument>("CashLiability", cashLiabilitySchema);