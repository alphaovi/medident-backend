import { Types } from "mongoose";

export type EmployeeStatus = "Active" | "Inactive";

export type AssignCustomer = {
  customer: Types.ObjectId;
  customerId: string;
};

export type AdvanceLoanPayment = {
  _id?: Types.ObjectId;
  amount: number;
  date: string;
  note?: string;
};

export type AdvanceLoan = {
  _id?: Types.ObjectId;
  amount: number;
  paidAmount: number;
  date: string;
  note?: string;
  payments: AdvanceLoanPayment[];
};

export type Employee = {
  id: string;
  name: string;
  designation: string;
  joiningDate: Date;
  salary: number;
  contact: string;
  status: EmployeeStatus;
  assignCustomers: AssignCustomer[];
  advanceLoan?: AdvanceLoan[];
};
