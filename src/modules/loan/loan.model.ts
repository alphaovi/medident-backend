import { Schema, model } from "mongoose";
import { ILoan, ILoanPayment } from "./loan.interface.js";

const LoanPaymentSchema = new Schema<ILoanPayment>(
  {
    date: { type: Date, required: true, default: Date.now },
    amount: { type: Number, required: true, min: 0.01 },
    receivedByUser: { type: Schema.Types.ObjectId, ref: "User" },
    bankAccount: { type: Schema.Types.ObjectId, ref: "BanksDetail" },
    note: { type: String, trim: true, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const LoanSchema = new Schema<ILoan>(
  {
    loanCode: { type: String, required: true, unique: true, trim: true },
    date: { type: Date, required: true, default: Date.now },
    loanType: {
      type: String,
      enum: ["employee", "company"],
      required: true,
    },
    employee: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      default: null,
    },
    borrowerName: { type: String, required: true, trim: true },
    companyAddress: { type: String, trim: true, default: "" },
    amount: { type: Number, required: true, min: 0.01 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueAmount: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true, default: "" },
    givenByUser: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    bankAccount: {
      type: Schema.Types.ObjectId,
      ref: "BanksDetail",
      required: true,
    },
    status: {
      type: String,
      enum: ["Running", "Paid"],
      default: "Running",
    },
    paymentHistory: {
      type: [LoanPaymentSchema],
      default: [],
    },
  },
  { timestamps: true }
);

LoanSchema.index({ createdAt: -1 });
LoanSchema.index({ status: 1, loanType: 1 });

export const Loan = model<ILoan>("Loan", LoanSchema);