import { Document, Types } from "mongoose";

export type IPaidLiabilityItem = {
  liabilityId: Types.ObjectId;
  principalPaid: number;
  interestPaid: number;
  totalPaid: number;
  expenseId?: Types.ObjectId | null;
  note?: string;
};

export type IPaidLiability = {
  paymentVoucherNo: string;
  paymentDate: Date;
  paidBy: Types.ObjectId;
  paidFrom: Types.ObjectId;
  items: IPaidLiabilityItem[];
  totalPrincipalPaid: number;
  totalInterestPaid: number;
  grandTotalPaid: number;
  receiptUrl?: string;
  note?: string;
  createdBy?: Types.ObjectId | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type IPaidLiabilityDocument = IPaidLiability & Document;