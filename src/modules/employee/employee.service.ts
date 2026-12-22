import mongoose from "mongoose";

import { Employee } from "./employee.interface.js";
import { EmployeeModel } from "./employee.model.js";
import { CustomerModel } from "../customers/customer.model.js";

// Helper function to generate unique employee id (e.g. EMP-0001)
const generateEmployeeId = async (): Promise<string> => {
  const lastEmployee = await EmployeeModel.findOne({}, { id: 1 })
    .sort({ createdAt: -1 })
    .lean();

  let nextIdNumber = 1;

  if (lastEmployee && lastEmployee.id) {
    const numericPart = parseInt(lastEmployee.id.replace("EMP-", ""), 10);
    if (!isNaN(numericPart)) {
      nextIdNumber = numericPart + 1;
    }
  }

  return `EMP-${String(nextIdNumber).padStart(4, "0")}`;
};

const validateAssignedCustomers = async (
  assignCustomers: Employee["assignCustomers"],
  session?: mongoose.ClientSession,
) => {
  for (const assignedCustomer of assignCustomers) {
    const customer = await CustomerModel.findById(
      assignedCustomer.customer,
    ).session(session ?? null);

    if (!customer) {
      throw new Error(`Customer not found: ${assignedCustomer.customer}`);
    }

    if (customer.id !== assignedCustomer.customerId) {
      throw new Error(
        `Customer ObjectId and Customer id do not match: ${assignedCustomer.customerId}`,
      );
    }
  }
};

const createEmployeeIntoDB = async (employee: Employee) => {
  if (employee.assignCustomers && employee.assignCustomers.length > 0) {
    await validateAssignedCustomers(employee.assignCustomers);
  }

  // Generate unique employee ID from backend
  employee.id = await generateEmployeeId();

  const result = await EmployeeModel.create(employee);

  // Update customer sr reference for created employee
  if (employee.assignCustomers && employee.assignCustomers.length > 0) {
    for (const item of employee.assignCustomers) {
      await CustomerModel.findByIdAndUpdate(item.customer, {
        sr: result._id,
      });
    }
  }

  return result.populate("assignCustomers.customer");
};

const getAllEmployeesFromDB = async () => {
  const result = await EmployeeModel.find().populate(
    "assignCustomers.customer",
  );

  return result;
};

const getSingleEmployeeFromDB = async (id: string) => {
  const result = await EmployeeModel.findOne({
    id,
  }).populate("assignCustomers.customer");

  return result;
};

const updateEmployeeIntoDB = async (
  id: string,
  employee: Partial<Employee>,
) => {
  const session = await mongoose.startSession();

  try {
    let result = null;
    await session.withTransaction(async () => {
      const existingEmployee = await EmployeeModel.findOne({ id }).session(
        session,
      );

      if (!existingEmployee) {
        throw new Error("Employee not found");
      }

      if (employee.assignCustomers) {
        await validateAssignedCustomers(employee.assignCustomers, session);

        const newCustomers = employee.assignCustomers || [];
        const oldCustomers = existingEmployee.assignCustomers || [];

        const oldCustomerIds = oldCustomers.map((item) =>
          item.customer ? item.customer.toString() : "",
        );

        const newCustomerIds = newCustomers.map((item) =>
          item.customer ? item.customer.toString() : "",
        );

        // 1. Release customers that were removed
        const removedCustomerIds = oldCustomerIds.filter(
          (customerId) => customerId && !newCustomerIds.includes(customerId),
        );

        for (const customerId of removedCustomerIds) {
          await CustomerModel.findByIdAndUpdate(
            customerId,
            { $set: { sr: null } },
            { session },
          );
        }

        // 2. Assign new customers and update their sr reference
        for (const assignedCustomer of newCustomers) {
          const customerDoc = await CustomerModel.findById(
            assignedCustomer.customer,
          ).session(session);

          if (!customerDoc) {
            throw new Error(`Customer not found: ${assignedCustomer.customer}`);
          }

          customerDoc.sr = existingEmployee._id;
          await customerDoc.save({ session });
        }
      }

      result = await EmployeeModel.findOneAndUpdate({ id }, employee, {
        new: true,
        runValidators: true,
        session,
      });
    });

    result = await EmployeeModel.findOne({
      id,
    }).populate("assignCustomers.customer");

    return result;
  } finally {
    await session.endSession();
  }
};

const deleteSingleEmployeeFromDB = async (id: string) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const employee = await EmployeeModel.findOne({ id }).session(session);

      if (!employee) {
        throw new Error("Employee not found");
      }

      if (employee.assignCustomers && employee.assignCustomers.length > 0) {
        // Free up associated customers sr reference before deleting
        for (const item of employee.assignCustomers) {
          await CustomerModel.findByIdAndUpdate(
            item.customer,
            { $set: { sr: null } },
            { session },
          );
        }
      }

      await EmployeeModel.findOneAndDelete({ id }, { session });
    });

    return true;
  } finally {
    await session.endSession();
  }
};

// Advance / Loan Services
const addAdvanceLoanIntoDB = async (
  id: string,
  payload: { amount: number; date: string; note?: string },
) => {
  const result = await EmployeeModel.findOneAndUpdate(
    { id },
    {
      $push: {
        advanceLoan: {
          amount: payload.amount,
          paidAmount: 0,
          date: payload.date,
          note: payload.note || "",
          payments: [],
        },
      },
    },
    { new: true, runValidators: true },
  ).populate("assignCustomers.customer");

  return result;
};

const payAdvanceLoanIntoDB = async (
  id: string,
  loanId: string,
  payload: { amount: number; date: string; note?: string },
) => {
  const result = await EmployeeModel.findOneAndUpdate(
    { id, "advanceLoan._id": loanId },
    {
      $push: {
        "advanceLoan.$.payments": {
          amount: payload.amount,
          date: payload.date,
          note: payload.note || "",
        },
      },
      $inc: {
        "advanceLoan.$.paidAmount": payload.amount,
      },
    },
    { new: true, runValidators: true },
  ).populate("assignCustomers.customer");

  return result;
};

export const EmployeeServices = {
  createEmployeeIntoDB,
  getAllEmployeesFromDB,
  getSingleEmployeeFromDB,
  updateEmployeeIntoDB,
  deleteSingleEmployeeFromDB,
  addAdvanceLoanIntoDB,
  payAdvanceLoanIntoDB,
};
