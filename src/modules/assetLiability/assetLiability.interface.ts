import { Document, Types } from "mongoose";

export type TAssetLiabilityPayment = {
  _id?: Types.ObjectId;
  paymentVoucherNo: string;
  date: Date;
  paidByUser: Types.ObjectId;
  bankAccount: Types.ObjectId;
  paidAmount: number;
  note?: string;
  createdAt?: Date;
};

export type IAssetLiability = {
  voucherNo: string;
  date: Date;
  assetRecordId: Types.ObjectId;
  assetsGroup: Types.ObjectId;
  assetsSubGroup: Types.ObjectId;
  supplierName?: string;
  assetSummary: string;
  totalAssetCost: number;
  downPayment: number;
  payableAmount: number; // বকেয়া মূল টাকা
  paidAmount: number;    // কিস্তিতে পরিশোধিত টাকা
  dueAmount: number;     // অবশিষ্ট বকেয়া
  status: "due" | "partial" | "paid";
  notes?: string;
  payments: TAssetLiabilityPayment[];
  createdBy?: Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export type IAssetLiabilityDocument = IAssetLiability & Document;