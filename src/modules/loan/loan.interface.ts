import { Types } from "mongoose";

export type TLoanType = "employee" | "company";
export type TLoanStatus = "Running" | "Paid";

export interface ILoanPayment {
  _id?: Types.ObjectId;
  date: Date;
  amount: number;
  receivedByUser?: Types.ObjectId;
  bankAccount?: Types.ObjectId;
  note?: string;
  createdAt?: Date;
}

export interface ILoan {
  loanCode: string;
  date: Date;
  loanType: TLoanType;
  employee?: Types.ObjectId | null;
  borrowerName: string;
  companyAddress?: string;
  amount: number;
  paidAmount: number;
  dueAmount: number;
  note?: string;
  givenByUser: Types.ObjectId;
  bankAccount: Types.ObjectId;
  status: TLoanStatus;
  paymentHistory: ILoanPayment[];
  createdAt?: Date;
  updatedAt?: Date;
}