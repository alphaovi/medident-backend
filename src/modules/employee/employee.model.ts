import { Schema, model } from "mongoose";
import { Employee } from "./employee.interface.js";

const AssignCustomerSchema = new Schema(
  {
    customer: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: [true, "Customer reference is required"],
    },

    customerId: {
      type: String,
      required: [true, "Customer id is required"],
      trim: true,
    },
  },
  {
    _id: false,
  },
);

const AdvanceLoanPaymentSchema = new Schema(
  {
    amount: {
      type: Number,
      required: [true, "Payment amount is required"],
      min: [0.01, "Payment amount must be greater than 0"],
    },
    date: {
      type: String,
      required: [true, "Payment date is required"],
      trim: true,
    },
    note: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    _id: true,
    timestamps: true,
  },
);

const AdvanceLoanSchema = new Schema(
  {
    amount: {
      type: Number,
      required: [true, "Loan amount is required"],
      min: [0.01, "Loan amount must be greater than 0"],
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: [0, "Paid amount cannot be negative"],
    },
    date: {
      type: String,
      required: [true, "Loan date is required"],
      trim: true,
    },
    note: {
      type: String,
      default: "",
      trim: true,
    },
    payments: {
      type: [AdvanceLoanPaymentSchema],
      default: [],
    },
  },
  {
    _id: true,
    timestamps: true,
  },
);

const EmployeeSchema = new Schema<Employee>(
  {
    id: {
      type: String,
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: [true, "Employee name is required"],
      trim: true,
    },

    designation: {
      type: String,
      required: [true, "Designation is required"],
      trim: true,
    },

    joiningDate: {
      type: Date,
      required: [true, "Joining date is required"],
    },

    salary: {
      type: Number,
      required: [true, "Salary is required"],
      min: [0, "Salary cannot be negative"],
    },

    contact: {
      type: String,
      required: [true, "Contact number is required"],
      trim: true,
    },

    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
      required: true,
    },

    assignCustomers: {
      type: [AssignCustomerSchema],
      default: [],
    },

    advanceLoan: {
      type: [AdvanceLoanSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

export const EmployeeModel = model<Employee>("Employee", EmployeeSchema);
