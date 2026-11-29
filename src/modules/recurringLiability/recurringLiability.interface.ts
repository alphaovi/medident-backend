import { Document, Types } from "mongoose";
import { TLiabilitySource } from "../addLiability/addLiability.interface.js";

export type IRecurringLiability = {
  title: string; // যেমন: "Office Rent", "Staff Salary - Rahim", "Internet Bill", "Electricity Bill"
  liabilityGroup: Types.ObjectId;
  liabilitySubgroup: Types.ObjectId;
  liabilitySource: TLiabilitySource;
  sourceDetails: string; // বাড়িওয়ালা / কর্মচারী / DESCO / ISP নাম
  user: Types.ObjectId;
  expenseGroup?: Types.ObjectId | null;
  expenseType?: Types.ObjectId | null;
  defaultAmount: number; // ফিক্সড বিল হলে টাকার অঙ্ক (যেমন 5000), আর কারেন্ট বিলের মতো পরিবর্তনশীল হলে 0 দিতে পারেন
  billingDayOfMonth: number; // মাসের কত তারিখে অটোমেটিক তৈরি হবে (1 - 28)
  isActive: boolean;
  lastGeneratedMonth?: string; // যেমন: "2026-11"
  note?: string;
  createdBy?: Types.ObjectId | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
};

export type IRecurringLiabilityDocument = IRecurringLiability & Document;