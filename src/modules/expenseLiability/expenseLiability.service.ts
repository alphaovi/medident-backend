import mongoose from "mongoose";
import { ExpenseLiability } from "./expenseLiability.model.js";
import { ExpenseGroupModel } from "../expenseGroup/expenseGroup.model.js";
import { ExpenseTypeModel } from "../expenseType/expenseType.model.js";
import { ExpenseModel } from "../expense/expense.model.js";
import { BanksDetailModel } from "../banksDetail/banksDetail.model.js";
import { BanksDetailServices } from "../banksDetail/banksDetail.service.js";
import { IJwtPayload } from "../user/user.interface.js";

const round4 = (num: number): number => Number(Number(num).toFixed(4));

const isAdminUser = (requester: IJwtPayload) => {
  const role = requester.role?.toLowerCase();
  return role === "admin" || role === "superadmin" || role === "super_admin";
};

const generateExpLiabilityVoucherNo = async (targetDate: Date): Promise<string> => {
  const month = String(targetDate.getMonth() + 1).padStart(2, "0");
  const year = targetDate.getFullYear();
  const prefix = `EL-${month}-${year}-`;

  const lastDoc = await ExpenseLiability.findOne({
    voucherNo: { $regex: `^${prefix}` },
  })
    .sort({ createdAt: -1 })
    .select("voucherNo");

  let nextSeq = 1;
  if (lastDoc?.voucherNo) {
    const lastPart = lastDoc.voucherNo.split("-").pop();
    const parsed = Number(lastPart);
    if (!Number.isNaN(parsed)) {
      nextSeq = parsed + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(5, "0")}`;
};

const populateExpLiabilityQuery = (query: any) =>
  query.populate([
    { path: "expenseGroup", select: "expenseGroupName" },
    { path: "expenseType", select: "expenseTypeName" },
    { path: "linkedExpenseId", select: "date amount status notes" },
    { path: "payments.paidByUser", select: "name email" },
    { path: "payments.bankAccount", select: "bankName accountNo accountName" },
  ]);

const createExpenseLiabilityIntoDB = async (payload: any, requester: IJwtPayload) => {
  const group = await ExpenseGroupModel.findById(payload.expenseGroup);
  if (!group) throw new Error("Selected Expense Group does not exist");

  const type = await ExpenseTypeModel.findById(payload.expenseType);
  if (!type) throw new Error("Selected Expense Sub-Group (Type) does not exist");

  if (String(type.expenseTypeGroup) !== String(group._id)) {
    throw new Error("Selected Expense Type does not belong to the selected Expense Group");
  }

  const amount = round4(Number(payload.amount || 0));
  if (amount <= 0) throw new Error("Amount must be greater than 0");

  const expenseDate = payload.date ? new Date(payload.date) : new Date();
  const voucherNo = await generateExpLiabilityVoucherNo(expenseDate);
  const expLiabilityId = new mongoose.Types.ObjectId();

  const userNote = payload.notes?.trim() || "";
  const formattedExpenseNote = userNote
    ? `${userNote} (Via Liability • ${voucherNo})`
    : `${group.expenseGroupName} - ${type.expenseTypeName} (Via Liability • ${voucherNo})`;

  // শুরুতে Expense কালেকশনে 'pending' স্ট্যাটাসে তৈরি হবে; পরে Expense List থেকে approve/hold/pending আপডেট করা যাবে
  const createdExpense = await ExpenseModel.create({
    date: expenseDate,
    expenseGroup: group._id,
    expenseType: type._id,
    paidBy: new mongoose.Types.ObjectId(requester.userId),
    paidFrom: null,
    amount,
    notes: formattedExpenseNote,
    status: "pending",
    approvedBy: null,
    approvedAt: null,
    linkedExpenseLiabilityId: expLiabilityId,
  });

  try {
    const created = await ExpenseLiability.create({
      _id: expLiabilityId,
      voucherNo,
      date: expenseDate,
      expenseGroup: group._id,
      expenseType: type._id,
      amount,
      paidAmount: 0,
      dueAmount: amount,
      approvalStatus: "pending",
      status: "due",
      linkedExpenseId: createdExpense._id,
      notes: userNote,
      payments: [],
      createdBy: new mongoose.Types.ObjectId(requester.userId),
    });

    return await populateExpLiabilityQuery(ExpenseLiability.findById(created._id));
  } catch (err) {
    await ExpenseModel.findByIdAndDelete(createdExpense._id);
    throw err;
  }
};

const getAllExpenseLiabilitiesFromDB = async (query: Record<string, any> = {}) => {
  const filter: Record<string, any> = {};
  if (query.status && ["due", "partial", "paid"].includes(query.status)) {
    filter.status = query.status;
  } else if (query.onlyUnpaid === "true") {
    filter.status = { $in: ["due", "partial"] };
  }
  if (query.approvalStatus && ["pending", "hold", "approve"].includes(query.approvalStatus)) {
    filter.approvalStatus = query.approvalStatus;
  }
  if (query.expenseGroup) filter.expenseGroup = query.expenseGroup;
  if (query.expenseType) filter.expenseType = query.expenseType;

  return await populateExpLiabilityQuery(
    ExpenseLiability.find(filter).sort({ date: -1, createdAt: -1 })
  );
};

const payExpenseLiabilityIntoDB = async (
  id: string,
  payload: {
    paidByUser?: string;
    bankAccount: string;
    paidAmount: number;
    date?: string;
    note?: string;
  },
  requester: IJwtPayload
) => {
  const doc = await ExpenseLiability.findById(id);
  if (!doc) throw new Error("Expense liability not found");

  // শুধুমাত্র Expense List থেকে 'approve' হওয়ার পরই পেমেন্ট করা যাবে
  if (doc.approvalStatus !== "approve") {
    throw new Error(
      `Cannot pay while expense status is "${doc.approvalStatus}". Please approve it from Expense List first.`
    );
  }

  if (doc.dueAmount <= 0 && doc.paidAmount >= doc.amount) {
    throw new Error("This expense liability is already fully paid");
  }

  const payAmt = round4(Number(payload.paidAmount || 0));
  if (payAmt <= 0) throw new Error("Payment amount must be greater than 0");
  if (payAmt > round4(doc.dueAmount + 0.0001)) {
    throw new Error(`Payment amount (৳${payAmt}) cannot exceed due amount (৳${doc.dueAmount})`);
  }

  const bankDoc = await BanksDetailModel.findById(payload.bankAccount);
  if (!bankDoc) throw new Error("Selected bank account not found");

  const bankOwnerId =
    typeof bankDoc.user === "object" && bankDoc.user !== null && "_id" in bankDoc.user
      ? String((bankDoc.user as any)._id)
      : String(bankDoc.user);

  const admin = isAdminUser(requester);

  // Admin না হলে শুধুমাত্র নিজের ব্যাংক অ্যাকাউন্ট থেকেই পেমেন্ট করতে পারবেন
  if (!admin && bankOwnerId !== String(requester.userId)) {
    throw new Error("Forbidden: You can only pay from your own bank account");
  }

  const effectivePayerId = admin ? payload.paidByUser || bankOwnerId : String(requester.userId);
  if (admin && payload.paidByUser && bankOwnerId !== String(payload.paidByUser)) {
    throw new Error("Selected bank account does not belong to the selected payer user");
  }

  const payDate = payload.date ? new Date(payload.date) : new Date();
  const paymentVoucherNo = `PAY-EL-${Date.now().toString().slice(-6)}`;

  // পেমেন্টের তারিখে ব্যাংক থেকে টাকা মাইনাস (-) হবে
  await BanksDetailServices.recordExpenseOutFromBank({
    bankId: bankDoc._id,
    amount: payAmt,
    date: payDate,
    referenceId: doc._id,
    note: `Expense Liability Payment (${doc.voucherNo} / ${paymentVoucherNo})`,
  });

  const nextPaid = round4(doc.paidAmount + payAmt);
  const nextDue = round4(Math.max(0, doc.amount - nextPaid));
  const isFullyPaid = nextDue === 0 && nextPaid >= doc.amount;

  doc.paidAmount = nextPaid;
  doc.dueAmount = nextDue;
  doc.status = isFullyPaid ? "paid" : nextPaid > 0 ? "partial" : "due";
  doc.payments.push({
    paymentVoucherNo,
    date: payDate,
    paidByUser: new mongoose.Types.ObjectId(effectivePayerId),
    bankAccount: bankDoc._id,
    paidAmount: payAmt,
    note: payload.note?.trim() || "",
  });

  if (doc.linkedExpenseId && isFullyPaid) {
    await ExpenseModel.findByIdAndUpdate(doc.linkedExpenseId, {
      paidBy: new mongoose.Types.ObjectId(effectivePayerId),
      paidFrom: bankDoc._id,
    });
  }

  await doc.save();
  return await populateExpLiabilityQuery(ExpenseLiability.findById(doc._id));
};

const reverseExpenseLiabilityPaymentFromDB = async (liabilityId: string, paymentId: string) => {
  const doc = await ExpenseLiability.findById(liabilityId);
  if (!doc) throw new Error("Expense liability not found");

  const payment = doc.payments.find((p: any) => String(p._id) === String(paymentId));
  if (!payment) throw new Error("Payment record not found");

  await BanksDetailServices.recordAssetSellDepositIntoBank({
    bankId: payment.bankAccount,
    amount: payment.paidAmount,
    date: new Date(),
    referenceId: doc._id,
    note: `Reversed Expense Liability Payment (${payment.paymentVoucherNo})`,
  });

  doc.payments = doc.payments.filter((p: any) => String(p._id) !== String(paymentId));
  const nextPaid = round4(doc.payments.reduce((sum, p) => sum + Number(p.paidAmount || 0), 0));
  const nextDue = round4(Math.max(0, doc.amount - nextPaid));

  doc.paidAmount = nextPaid;
  doc.dueAmount = nextDue;
  doc.status = nextDue === 0 && nextPaid >= doc.amount ? "paid" : nextPaid > 0 ? "partial" : "due";

  await doc.save();
  return await populateExpLiabilityQuery(ExpenseLiability.findById(doc._id));
};

const deleteExpenseLiabilityFromDB = async (id: string) => {
  const doc = await ExpenseLiability.findById(id);
  if (!doc) return null;
  if (doc.paidAmount > 0) {
    throw new Error("Cannot delete expense liability with existing payments. Reverse payments first.");
  }

  if (doc.linkedExpenseId) {
    await ExpenseModel.findByIdAndDelete(doc.linkedExpenseId);
  }
  return await ExpenseLiability.findByIdAndDelete(id);
};

export const ExpenseLiabilityService = {
  createExpenseLiabilityIntoDB,
  getAllExpenseLiabilitiesFromDB,
  payExpenseLiabilityIntoDB,
  reverseExpenseLiabilityPaymentFromDB,
  deleteExpenseLiabilityFromDB,
};