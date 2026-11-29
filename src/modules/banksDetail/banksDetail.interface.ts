import { Document, Schema, Types } from "mongoose";

export type IBankTransactionType =
  | "deposit"
  | "transfer_in"
  | "transfer_out"
  | "expense"
  | "asset_purchase"
  | "asset_sell"
  | "liability_in"
  | "liability_paid";

export type IBankTransactionDirection = "in" | "out";

export type IBankTransaction = {
  bankAccount: Schema.Types.ObjectId;
  type: IBankTransactionType;
  direction: IBankTransactionDirection;
  amount: number;
  date: Date;
  fromAccount?: Schema.Types.ObjectId | null;
  toAccount?: Schema.Types.ObjectId | null;
  referenceId?: Schema.Types.ObjectId | null;
  note?: string;
};

export type IBanksDetail = Document & {
  user: Types.ObjectId;
  bankName: string;
  accountNo?: string;
  accountName: string;
  branch?: string;
  details?: string;
  isActive?: boolean;
  openingBalance?: number;
  currentBalance: number;
  transactions: IBankTransaction[];
};

// আপনার অন্য ফাইলে IBankDetail টাইপ নাম ব্যবহার হয়ে থাকলে সেটির জন্য অ্যালিয়াস
export type IBankDetail = IBanksDetail;