import { Schema, model } from "mongoose";
import {
  IExpenseLiabilityDocument,
  TExpenseLiabilityPayment,
} from "./expenseLiability.interface.js";

const expenseLiabilityPaymentSchema = new Schema<TExpenseLiabilityPayment>(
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

const expenseLiabilitySchema = new Schema<IExpenseLiabilityDocument>(
  {
    voucherNo: { type: String, required: true, unique: true, trim: true },
    date: { type: Date, required: true },
    expenseGroup: { type: Schema.Types.ObjectId, ref: "ExpenseGroup", required: true },
    expenseType: { type: Schema.Types.ObjectId, ref: "ExpenseType", required: true },
    amount: { type: Number, required: true, min: 0.01 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueAmount: { type: Number, required: true, min: 0 },
    approvalStatus: {
      type: String,
      enum: ["pending", "hold", "approve"],
      default: "pending",
      index: true,
    },
    status: {
      type: String,
      enum: ["due", "partial", "paid"],
      default: "due",
      index: true,
    },
    linkedExpenseId: { type: Schema.Types.ObjectId, ref: "Expense", default: null },
    notes: { type: String, trim: true, default: "" },
    payments: { type: [expenseLiabilityPaymentSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, versionKey: false }
);

export const ExpenseLiability = model<IExpenseLiabilityDocument>(
  "ExpenseLiability",
  expenseLiabilitySchema
);