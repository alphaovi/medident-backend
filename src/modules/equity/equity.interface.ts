import { Document, Types } from "mongoose";

export type IEquityInvestmentHistory = {
  _id?: Types.ObjectId;
  date: Date | string;
  amount: number;
  depositToBank?: Types.ObjectId | null;
  note?: string;
};

export type IShareholderEquity = {
  shareholderName: string;
  phone: string;
  email?: string;
  address?: string;
  nidOrRegNo?: string;
  equityAmount: number;
  sharePercentage: number;
  joinDate: Date | string;
  isActive: boolean;
  notes?: string;
  investments: IEquityInvestmentHistory[];
  createdBy?: Types.ObjectId | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type IShareholderEquityDocument = IShareholderEquity & Document;

export type IShareTransfer = {
  transferVoucherNo: string;
  date: Date | string;
  sellerId: Types.ObjectId;
  sellerName: string;
  buyerId: Types.ObjectId;
  buyerName: string;
  transferredPercentage: number;
  transferredEquityValue: number;
  salePrice: number;
  sellerPrevPercentage: number;
  sellerNewPercentage: number;
  buyerPrevPercentage: number;
  buyerNewPercentage: number;
  notes?: string;
  createdBy?: Types.ObjectId | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type IShareTransferDocument = IShareTransfer & Document;