import { Document, Types } from "mongoose";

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
  date: Date; // কোন মাস/তারিখের বকেয়া খরচ
  expenseGroup: Types.ObjectId;
  expenseType: Types.ObjectId;
  amount: number;
  paidAmount: number;
  dueAmount: number;
  status: "due" | "partial" | "paid";
  linkedExpenseId?: Types.ObjectId | null;
  notes?: string;
  payments: TExpenseLiabilityPayment[];
  createdBy?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export type IExpenseLiabilityDocument = IExpenseLiability & Document;