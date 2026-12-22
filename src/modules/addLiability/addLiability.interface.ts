import { Document, Types } from "mongoose";

export type TLiabilityType = "loan" | "payable" | "asset_due";
export type TLiabilityStatus = "due" | "partial" | "paid";
export type TInterestMode = "none" | "percentage" | "fixed";

export type ILiabilityInterestLog = {
  _id?: Types.ObjectId;
  date: Date;
  amount: number;
  note?: string;
  addedBy?: Types.ObjectId | null;
};

export type ILiabilityPaymentLog = {
  _id?: Types.ObjectId;
  paidLiabilityId?: Types.ObjectId | null;
  date: Date;
  paidBy?: Types.ObjectId | null;
  paidFrom?: Types.ObjectId | null;
  principalPaid: number;
  interestPaid: number;
  amount: number;
  expenseId?: Types.ObjectId | null;
  note?: string;
};

export type IAddLiability = {
  voucherNo: string;
  date: Date;
  liabilityGroup: Types.ObjectId;
  liabilitySubgroup: Types.ObjectId;

  // loan = নগদ/ব্যাংক লোন (ব্যাংকে টাকা + হবে; পরিশোধে শুধু Interest Expense-এ যাবে)
  // payable = বকেয়া বিল/ভাড়া/ভেন্ডর বিল (পরিশোধে পুরো টাকা Expense-এ যাবে)
  // asset_due = বাকিতে অ্যাসেট কেনা (Assets মডেলের সাথে সিঙ্ক থাকবে)
  liabilityType: TLiabilityType;
  sourceDetails: string; // Title / Lender / Vendor / Bill Name

  // ইউজার ও ব্যাংক অ্যাকাউন্ট
  user: Types.ObjectId;
  bankAccount?: Types.ObjectId | null;

  // বকেয়া বিলের ক্ষেত্রে কোন ExpenseGroup ও ExpenseType-এ খরচ হিসেবে যোগ হবে
  expenseGroup?: Types.ObjectId | null;
  expenseType?: Types.ObjectId | null;

  // অ্যাসেট রেফারেন্স
  assetRecordId?: Types.ObjectId | null;

  // মূল টাকা, সুদ ও ব্যালেন্স হিসাব
  principalAmount: number;
  interestMode: TInterestMode;
  interestValue: number;
  interestAmount: number;
  totalPayable: number;

  paidPrincipal: number;
  paidInterest: number;
  paidAmount: number;
  dueAmount: number;

  status: TLiabilityStatus;
  note?: string;
  interestLogs: ILiabilityInterestLog[];
  payments: ILiabilityPaymentLog[];

  createdBy?: Types.ObjectId | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type IAddLiabilityDocument = IAddLiability & Document;