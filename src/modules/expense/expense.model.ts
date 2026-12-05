import { Schema, model, Types } from "mongoose";
import { IExpense } from "./expense.interface.js";

export type IExpenseExtended = IExpense & {
  paidFrom?: Types.ObjectId | null;
  linkedExpenseLiabilityId?: Types.ObjectId | null;
};

const expenseSchema = new Schema<IExpenseExtended>(
  {
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expenseGroup: {
      type: Schema.Types.ObjectId,
      ref: "ExpenseGroup",
      required: true,
    },
    expenseType: {
      type: Schema.Types.ObjectId,
      ref: "ExpenseType",
      required: true,
    },
    paidBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    paidFrom: {
      type: Schema.Types.ObjectId,
      ref: "BanksDetail",
      required: false,
      default: null,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, "Amount must be greater than 0"],
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "hold", "approve"],
      default: "pending",
      index: true,
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    linkedExpenseLiabilityId: {
      type: Schema.Types.ObjectId,
      ref: "ExpenseLiability",
      default: null,
    },
  },
  { timestamps: true }
);

export const ExpenseModel = model<IExpenseExtended>("Expense", expenseSchema);