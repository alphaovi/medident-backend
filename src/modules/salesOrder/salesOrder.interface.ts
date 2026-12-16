import { Schema, Document } from "mongoose";

export type ISaleOrderItem = {
  state: string;
  customer: Schema.Types.ObjectId;
  group: Schema.Types.ObjectId;
  subGroup: Schema.Types.ObjectId;
  product: Schema.Types.ObjectId;
  quantity: number;
  unitPrice: number;
  discountType: "percentage" | "fixed";
  discountValue: number;
  discountAmount: number;
  totalPrice: number;
  afterDiscount: number;
};

export type IPaymentBankSnapshot = {
  bankName?: string;
  accountNo?: string;
  accountName?: string;
  branch?: string;
  details?: string;
};

export type IPaymentHistory = {
  date: Date;
  amount: number;
  paymentMethod?: string;
  bankId?: Schema.Types.ObjectId | null;
  bankDetails?: IPaymentBankSnapshot | null;
  status?: string;
  note?: string;
  receipt?: string | null;
};

export type ICustomerRequestedDiscount = {
  amount: number;
  givenBy: Schema.Types.ObjectId;
  date: Date;
};

export type ISaleOrder = Document & {
  stateOrRegion: string;
  customer: Schema.Types.ObjectId;
  orderDate: Date;
  products: ISaleOrderItem[];
  generalDiscountType: "percentage" | "fixed";
  generalDiscountValue: number;
  customerRequestedDiscount: ICustomerRequestedDiscount[];
  customerRequestedDiscountTotal: number;
  subtotal: number;
  grandTotal: number;
  paidAmount: number;
  dueAmount: number;
  payments: IPaymentHistory[];
  status: "pending" | "approved" | "delivered" | "cancelled";
};