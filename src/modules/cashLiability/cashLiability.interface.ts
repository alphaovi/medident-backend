import { Document, Types } from "mongoose";

export type TInterestMode = "none" | "percentage" | "fixed";
export type TLiabilityStatus = "due" | "partial" | "paid";

export type TCashLiabilityPayment = {
  _id?: Types.ObjectId;
  paymentVoucherNo: string;
  date: Date;
  paidByUser: Types.ObjectId;
  bankAccount: Types.ObjectId;
  paidAmount: number;
  note?: string;
  createdAt?: Date;
};

export type ICashLiability = {
  voucherNo: string;
  date: Date;
  liabilityGroup: Types.ObjectId;
  liabilitySubgroup: Types.ObjectId;
  depositUser: Types.ObjectId;
  depositBankAccount: Types.ObjectId;
  amount: number;
  interestMode: TInterestMode;
  interestValue: number;
  interestAmount: number;
  totalPayable: number;
  paidAmount: number;
  dueAmount: number;
  status: TLiabilityStatus;
  notes?: string;
  payments: TCashLiabilityPayment[];
  createdBy?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export type ICashLiabilityDocument = ICashLiability & Document;