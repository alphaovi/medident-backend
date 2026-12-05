import { Document, Types } from "mongoose";

export type TExpenseLiabilityApprovalStatus = "pending" | "hold" | "approve";
export type TExpenseLiabilityPaymentStatus = "due" | "partial" | "paid";

export type TExpenseLiabilityPayment = {
  _id?: Types.ObjectId;
  paymentVoucherNo: string;
  date: Date;
  paidByUser: Types.ObjectId;
  bankAccount: Types.ObjectId;
  paidAmount: number;
  note?: string;
  createdAt?: Date;
};

export type IExpenseLiability = {
  voucherNo: string;
  date: Date;
  expenseGroup: Types.ObjectId;
  expenseType: Types.ObjectId;
  amount: number;
  paidAmount: number;
  dueAmount: number;
  approvalStatus: TExpenseLiabilityApprovalStatus; // pending | hold | approve (Expense List থেকে নিয়ন্ত্রিত)
  status: TExpenseLiabilityPaymentStatus; // due | partial | paid
  linkedExpenseId?: Types.ObjectId | null;
  notes?: string;
  payments: TExpenseLiabilityPayment[];
  createdBy?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export type IExpenseLiabilityDocument = IExpenseLiability & Document;