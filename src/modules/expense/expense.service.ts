import mongoose from "mongoose";
import { ExpenseModel } from "./expense.model.js";
import { UserModel } from "../user/user.model.js";
import { BanksDetailModel } from "../banksDetail/banksDetail.model.js";
import { BanksDetailServices } from "../banksDetail/banksDetail.service.js";
import { ExpenseGroupModel } from "../expenseGroup/expenseGroup.model.js";
import { ExpenseTypeModel } from "../expenseType/expenseType.model.js";
import { ExpenseLiability } from "../expenseLiability/expenseLiability.model.js";
import { IJwtPayload } from "../user/user.interface.js";
import { TExpenseStatus } from "./expense.interface.js";

const createError = (message: string, statusCode = 400) => {
  const err: any = new Error(message);
  err.statusCode = statusCode;
  return err;
};

const isAdminUser = (requester: IJwtPayload) => {
  const role = requester.role?.toLowerCase();
  return role === "admin" || role === "superadmin" || role === "super_admin";
};

// Expense-এর আসল নাম (ExpenseType / ExpenseGroup / Notes) দিয়ে পরিষ্কার লেবেল তৈরি
const buildExpenseTransactionLabel = async (
  expenseDoc: {
    expenseGroup?: any;
    expenseType?: any;
    notes?: string;
  },
  prefix = "Expense"
): Promise<string> => {
  let typeName =
    typeof expenseDoc.expenseType === "object" &&
    expenseDoc.expenseType !== null
      ? expenseDoc.expenseType.expenseTypeName
      : "";

  let groupName =
    typeof expenseDoc.expenseGroup === "object" &&
    expenseDoc.expenseGroup !== null
      ? expenseDoc.expenseGroup.expenseGroupName
      : "";

  if (!typeName && expenseDoc.expenseType) {
    const tDoc = await ExpenseTypeModel.findById(expenseDoc.expenseType).select(
      "expenseTypeName"
    );
    typeName = tDoc?.expenseTypeName || "";
  }

  if (!groupName && expenseDoc.expenseGroup) {
    const gDoc = await ExpenseGroupModel.findById(
      expenseDoc.expenseGroup
    ).select("expenseGroupName");
    groupName = gDoc?.expenseGroupName || "";
  }

  const title = typeName || groupName || "General";
  const cleanUserNote = (expenseDoc.notes || "")
    .replace(/\(?\s*Ref\s*:\s*[a-fA-F0-9]{24}\s*\)?/gi, "")
    .trim();

  if (cleanUserNote && cleanUserNote.toLowerCase() !== title.toLowerCase()) {
    return `${prefix}: ${title} (${cleanUserNote})`;
  }
  return `${prefix}: ${title}`;
};

const populateExpenseQuery = (query: any) =>
  query
    .populate("expenseGroup", "expenseGroupName isActive")
    .populate("expenseType", "expenseTypeName isActive")
    .populate("paidBy", "name email role phone")
    .populate("paidFrom", "bankName accountNo accountName currentBalance user")
    .populate("approvedBy", "name email role")
    .populate(
      "linkedExpenseLiabilityId",
      "voucherNo approvalStatus status paidAmount dueAmount"
    );

const createExpenseIntoDB = async (payload: any, requester: IJwtPayload) => {
  const admin = isAdminUser(requester);

  const payerDoc = await UserModel.findById(payload.paidBy).select(
    "_id name email role"
  );
  if (!payerDoc) {
    throw createError("Selected paidBy user not found", 404);
  }

  if (!admin && String(payerDoc._id) !== String(requester.userId)) {
    throw createError(
      "Forbidden: You can only record expense for your own account",
      403
    );
  }

  const bankDoc = payload.paidFrom
    ? await BanksDetailModel.findById(payload.paidFrom)
    : null;
  if (payload.paidFrom && !bankDoc) {
    throw createError("Selected paidFrom bank account not found", 404);
  }

  if (bankDoc) {
    const bankOwnerId =
      typeof bankDoc.user === "object" &&
      bankDoc.user !== null &&
      "_id" in bankDoc.user
        ? String((bankDoc.user as any)._id)
        : String(bankDoc.user);

    if (!admin && bankOwnerId !== String(requester.userId)) {
      throw createError("Forbidden: You do not own this bank account", 403);
    }
  }

  const groupDoc = await ExpenseGroupModel.findById(payload.expenseGroup);
  if (!groupDoc) {
    throw createError("Expense group not found", 404);
  }

  const typeDoc = await ExpenseTypeModel.findById(payload.expenseType);
  if (!typeDoc) {
    throw createError("Expense type not found", 404);
  }

  const amount = Number(payload.amount);
  const expenseDate = payload.date ? new Date(payload.date) : new Date();

  const initialStatus: TExpenseStatus =
    admin && payload.status ? payload.status : "pending";

  const txNote = await buildExpenseTransactionLabel(
    {
      expenseGroup: groupDoc,
      expenseType: typeDoc,
      notes: payload.notes,
    },
    "Expense"
  );

  if (initialStatus === "approve" && bankDoc) {
    await BanksDetailServices.recordExpenseOutFromBank({
      bankId: bankDoc._id,
      amount,
      date: expenseDate,
      note: txNote,
    });
  }

  try {
    const created = await ExpenseModel.create({
      date: expenseDate,
      expenseGroup: new mongoose.Types.ObjectId(payload.expenseGroup),
      expenseType: new mongoose.Types.ObjectId(payload.expenseType),
      paidBy: new mongoose.Types.ObjectId(payload.paidBy),
      paidFrom: bankDoc ? bankDoc._id : null,
      amount,
      notes: payload.notes?.trim() || "",
      status: initialStatus,
      approvedBy:
        initialStatus === "approve"
          ? new mongoose.Types.ObjectId(requester.userId)
          : null,
      approvedAt: initialStatus === "approve" ? new Date() : null,
    });

    return await populateExpenseQuery(ExpenseModel.findById(created._id));
  } catch (err) {
    if (initialStatus === "approve" && bankDoc) {
      await BanksDetailServices.refundExpenseIntoBank({
        bankId: bankDoc._id,
        amount,
        date: expenseDate,
        note: `Rollback failed ${txNote}`,
      });
    }
    throw err;
  }
};

const getAllExpensesFromDB = async (
  requester: IJwtPayload,
  queryParams: Record<string, any> = {}
) => {
  const admin = isAdminUser(requester);
  const filter: Record<string, any> = admin ? {} : { paidBy: requester.userId };

  if (
    queryParams.status &&
    ["pending", "hold", "approve"].includes(String(queryParams.status))
  ) {
    filter.status = String(queryParams.status);
  }

  return await populateExpenseQuery(
    ExpenseModel.find(filter).sort({ date: -1, createdAt: -1 })
  );
};

const getApprovedExpenseReportsFromDB = async (
  requester: IJwtPayload,
  queryParams: Record<string, any> = {}
) => {
  const admin = isAdminUser(requester);
  const filter: Record<string, any> = {
    status: "approve",
    ...(admin ? {} : { paidBy: requester.userId }),
  };

  if (queryParams.startDate || queryParams.endDate) {
    filter.date = {};
    if (queryParams.startDate) {
      filter.date.$gte = new Date(queryParams.startDate);
    }
    if (queryParams.endDate) {
      const end = new Date(queryParams.endDate);
      end.setHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }

  if (
    queryParams.expenseGroup &&
    mongoose.isValidObjectId(queryParams.expenseGroup)
  ) {
    filter.expenseGroup = queryParams.expenseGroup;
  }

  if (
    queryParams.paidBy &&
    admin &&
    mongoose.isValidObjectId(queryParams.paidBy)
  ) {
    filter.paidBy = queryParams.paidBy;
  }

  return await populateExpenseQuery(
    ExpenseModel.find(filter).sort({ date: -1, createdAt: -1 })
  );
};

const getSingleExpenseFromDB = async (id: string, requester: IJwtPayload) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid expense ID", 400);
  }

  const expenseDoc = await populateExpenseQuery(ExpenseModel.findById(id));
  if (!expenseDoc) {
    throw createError("Expense not found", 404);
  }

  const admin = isAdminUser(requester);
  const payerId =
    typeof expenseDoc.paidBy === "object" &&
    expenseDoc.paidBy !== null &&
    "_id" in expenseDoc.paidBy
      ? String((expenseDoc.paidBy as any)._id)
      : String(expenseDoc.paidBy);

  if (!admin && payerId !== String(requester.userId)) {
    throw createError(
      "Forbidden: You do not have permission to view this expense",
      403
    );
  }

  return expenseDoc;
};

// Expense List থেকে Status Update (Pending / Hold / Approve)
const updateExpenseStatusIntoDB = async (
  id: string,
  newStatus: TExpenseStatus,
  requester: IJwtPayload
) => {
  if (!isAdminUser(requester)) {
    throw createError("Forbidden: Only admin can change expense status", 403);
  }

  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid expense ID", 400);
  }

  const existing = await ExpenseModel.findById(id);
  if (!existing) {
    throw createError("Expense not found", 404);
  }

  const oldStatus = existing.status || "pending";
  if (oldStatus === newStatus) {
    return await populateExpenseQuery(ExpenseModel.findById(id));
  }

  if (existing.linkedExpenseLiabilityId && newStatus !== "approve") {
    const linkedLiability = await ExpenseLiability.findById(
      existing.linkedExpenseLiabilityId
    );
    if (linkedLiability && linkedLiability.paidAmount > 0) {
      throw createError(
        "Cannot revert status to pending/hold because installment payments already exist in Liability List.",
        400
      );
    }
  }

  const amount = Number(existing.amount);

  if (existing.paidFrom) {
    if (oldStatus !== "approve" && newStatus === "approve") {
      const approveNote = await buildExpenseTransactionLabel(
        existing,
        "Expense"
      );
      await BanksDetailServices.recordExpenseOutFromBank({
        bankId: existing.paidFrom,
        amount,
        date: existing.date,
        referenceId: existing._id,
        note: approveNote,
      });
    }

    if (oldStatus === "approve" && newStatus !== "approve") {
      const revertNote = await buildExpenseTransactionLabel(
        existing,
        `Expense Refund (${newStatus})`
      );
      await BanksDetailServices.refundExpenseIntoBank({
        bankId: existing.paidFrom,
        amount,
        date: new Date(),
        referenceId: existing._id,
        note: revertNote,
      });
    }
  }

  const statusUpdate: Record<string, any> = {
    status: newStatus,
    approvedBy:
      newStatus === "approve"
        ? new mongoose.Types.ObjectId(requester.userId)
        : null,
    approvedAt: newStatus === "approve" ? new Date() : null,
  };

  await ExpenseModel.findByIdAndUpdate(id, statusUpdate, {
    new: true,
    runValidators: true,
  });

  if (existing.linkedExpenseLiabilityId) {
    await ExpenseLiability.findByIdAndUpdate(
      existing.linkedExpenseLiabilityId,
      {
        approvalStatus: newStatus,
      }
    );
  }

  return await populateExpenseQuery(ExpenseModel.findById(id));
};

const updateExpenseIntoDB = async (
  id: string,
  payload: any,
  requester: IJwtPayload
) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid expense ID", 400);
  }

  const existing = await ExpenseModel.findById(id);
  if (!existing) {
    throw createError("Expense not found", 404);
  }

  const admin = isAdminUser(requester);
  if (!admin && String(existing.paidBy) !== String(requester.userId)) {
    throw createError("Forbidden: You can only update your own expense", 403);
  }

  const oldStatus: TExpenseStatus = existing.status || "pending";

  if (!admin && oldStatus === "approve") {
    throw createError(
      "Approved expense cannot be edited by non-admin user",
      403
    );
  }

  if (!admin && payload.status && payload.status !== oldStatus) {
    throw createError("Forbidden: Only admin can change expense status", 403);
  }

  const nextStatus: TExpenseStatus =
    admin && payload.status ? payload.status : oldStatus;

  const nextPaidBy = payload.paidBy ?? String(existing.paidBy);
  if (!admin && String(nextPaidBy) !== String(requester.userId)) {
    throw createError(
      "Forbidden: You cannot assign expense to another user",
      403
    );
  }

  const nextPaidFrom =
    payload.paidFrom !== undefined
      ? payload.paidFrom
      : existing.paidFrom
      ? String(existing.paidFrom)
      : null;

  const nextAmount =
    payload.amount !== undefined
      ? Number(payload.amount)
      : Number(existing.amount);
  const nextDate = payload.date ? new Date(payload.date) : existing.date;

  const oldBankId = existing.paidFrom ? String(existing.paidFrom) : null;
  const newBankId = nextPaidFrom ? String(nextPaidFrom) : null;
  const oldAmount = Number(existing.amount);

  const nextGroupId = payload.expenseGroup ?? existing.expenseGroup;
  const nextTypeId = payload.expenseType ?? existing.expenseType;
  const nextNotes =
    payload.notes !== undefined ? payload.notes.trim() : existing.notes;

  const nextExpenseData = {
    expenseGroup: nextGroupId,
    expenseType: nextTypeId,
    notes: nextNotes,
  };

  if (oldStatus !== "approve" && nextStatus === "approve" && newBankId) {
    const label = await buildExpenseTransactionLabel(nextExpenseData, "Expense");
    await BanksDetailServices.recordExpenseOutFromBank({
      bankId: newBankId,
      amount: nextAmount,
      date: nextDate,
      referenceId: existing._id,
      note: label,
    });
  } else if (oldStatus === "approve" && nextStatus !== "approve" && oldBankId) {
    const label = await buildExpenseTransactionLabel(
      existing,
      `Expense Refund (${nextStatus})`
    );
    await BanksDetailServices.refundExpenseIntoBank({
      bankId: oldBankId,
      amount: oldAmount,
      date: nextDate,
      referenceId: existing._id,
      note: label,
    });
  } else if (
    oldStatus === "approve" &&
    nextStatus === "approve" &&
    oldBankId &&
    newBankId
  ) {
    if (oldBankId === newBankId) {
      const diff = nextAmount - oldAmount;
      if (diff > 0) {
        const label = await buildExpenseTransactionLabel(
          nextExpenseData,
          "Expense Adjustment (+)"
        );
        await BanksDetailServices.recordExpenseOutFromBank({
          bankId: newBankId,
          amount: diff,
          date: nextDate,
          referenceId: existing._id,
          note: label,
        });
      } else if (diff < 0) {
        const label = await buildExpenseTransactionLabel(
          nextExpenseData,
          "Expense Adjustment (-)"
        );
        await BanksDetailServices.refundExpenseIntoBank({
          bankId: newBankId,
          amount: Math.abs(diff),
          date: nextDate,
          referenceId: existing._id,
          note: label,
        });
      }
    } else {
      const movedInLabel = await buildExpenseTransactionLabel(
        nextExpenseData,
        "Expense"
      );
      const movedOutLabel = await buildExpenseTransactionLabel(
        existing,
        "Expense Refund (Moved Account)"
      );
      await BanksDetailServices.recordExpenseOutFromBank({
        bankId: newBankId,
        amount: nextAmount,
        date: nextDate,
        referenceId: existing._id,
        note: movedInLabel,
      });
      await BanksDetailServices.refundExpenseIntoBank({
        bankId: oldBankId,
        amount: oldAmount,
        date: nextDate,
        referenceId: existing._id,
        note: movedOutLabel,
      });
    }
  }

  const updatePayload: Record<string, unknown> = {
    date: nextDate,
    expenseGroup: payload.expenseGroup
      ? new mongoose.Types.ObjectId(payload.expenseGroup)
      : existing.expenseGroup,
    expenseType: payload.expenseType
      ? new mongoose.Types.ObjectId(payload.expenseType)
      : existing.expenseType,
    paidBy: new mongoose.Types.ObjectId(nextPaidBy),
    paidFrom: newBankId ? new mongoose.Types.ObjectId(newBankId) : null,
    amount: nextAmount,
    notes: nextNotes,
    status: nextStatus,
  };

  if (oldStatus !== "approve" && nextStatus === "approve") {
    updatePayload.approvedBy = new mongoose.Types.ObjectId(requester.userId);
    updatePayload.approvedAt = new Date();
  } else if (nextStatus !== "approve") {
    updatePayload.approvedBy = null;
    updatePayload.approvedAt = null;
  }

  await ExpenseModel.findByIdAndUpdate(id, updatePayload, {
    new: true,
    runValidators: true,
  });

  if (existing.linkedExpenseLiabilityId) {
    await ExpenseLiability.findByIdAndUpdate(
      existing.linkedExpenseLiabilityId,
      {
        approvalStatus: nextStatus,
      }
    );
  }

  return await populateExpenseQuery(ExpenseModel.findById(id));
};

const deleteExpenseFromDB = async (id: string, requester: IJwtPayload) => {
  if (!mongoose.isValidObjectId(id)) {
    throw createError("Invalid expense ID", 400);
  }

  const existing = await ExpenseModel.findById(id);
  if (!existing) {
    throw createError("Expense not found", 404);
  }

  const admin = isAdminUser(requester);
  if (!admin && String(existing.paidBy) !== String(requester.userId)) {
    throw createError("Forbidden: You can only delete your own expense", 403);
  }

  if (!admin && existing.status === "approve") {
    throw createError(
      "Approved expense cannot be deleted by non-admin user",
      403
    );
  }

  if (existing.linkedExpenseLiabilityId) {
    const linkedLiability = await ExpenseLiability.findById(
      existing.linkedExpenseLiabilityId
    );
    if (linkedLiability) {
      if (linkedLiability.paidAmount > 0) {
        throw createError(
          "Cannot delete this expense because installment payments already exist in Liability List.",
          400
        );
      }
      await ExpenseLiability.findByIdAndDelete(linkedLiability._id);
    }
  }

  if (existing.status === "approve" && existing.paidFrom) {
    const deleteRefundLabel = await buildExpenseTransactionLabel(
      existing,
      "Expense Refund (Deleted)"
    );
    await BanksDetailServices.refundExpenseIntoBank({
      bankId: existing.paidFrom,
      amount: Number(existing.amount),
      referenceId: existing._id,
      note: deleteRefundLabel,
    });
  }

  return await ExpenseModel.findByIdAndDelete(id);
};

export const ExpenseServices = {
  createExpenseIntoDB,
  getAllExpensesFromDB,
  getApprovedExpenseReportsFromDB,
  getSingleExpenseFromDB,
  updateExpenseStatusIntoDB,
  updateExpenseIntoDB,
  deleteExpenseFromDB,
};