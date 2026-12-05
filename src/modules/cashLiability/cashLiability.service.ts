import mongoose from "mongoose";
import { CashLiability } from "./cashLiability.model.js";
import { LiabilityGroup } from "../liabilityGroup/liabilityGroup.model.js";
import { LiabilitySubgroup } from "../liabilitySubgroup/liabilitySubgroup.model.js";
import { UserModel } from "../user/user.model.js";
import { BanksDetailModel } from "../banksDetail/banksDetail.model.js";
import { BanksDetailServices } from "../banksDetail/banksDetail.service.js";
import { IJwtPayload } from "../user/user.interface.js";

const round4 = (num: number): number => Number(Number(num).toFixed(4));

const isAdminUser = (requester: IJwtPayload) => {
  const role = requester.role?.toLowerCase();
  return role === "admin" || role === "superadmin" || role === "super_admin";
};

const generateCashVoucherNo = async (): Promise<string> => {
  const year = new Date().getFullYear();
  const count = await CashLiability.countDocuments();
  return `CL-${year}-${String(count + 1).padStart(4, "0")}-${Date.now().toString().slice(-3)}`;
};

const populateCashQuery = (query: any) =>
  query.populate([
    { path: "liabilityGroup", select: "groupName" },
    { path: "liabilitySubgroup", select: "subGroupName" },
    { path: "depositUser", select: "name email phone" },
    { path: "depositBankAccount", select: "bankName accountNo accountName currentBalance user" },
    { path: "payments.paidByUser", select: "name email" },
    { path: "payments.bankAccount", select: "bankName accountNo accountName" },
  ]);

const createCashLiabilityIntoDB = async (payload: any, requester?: IJwtPayload) => {
  const group = await LiabilityGroup.findById(payload.liabilityGroup);
  if (!group) throw new Error("Selected Liability Group does not exist");

  const subGroup = await LiabilitySubgroup.findById(payload.liabilitySubgroup);
  if (!subGroup || String(subGroup.groupId) !== String(group._id)) {
    throw new Error("Invalid Liability Sub-Group for the selected Group");
  }

  const userDoc = await UserModel.findById(payload.depositUser);
  if (!userDoc) throw new Error("Selected Deposit User does not exist");

  const bankDoc = await BanksDetailModel.findById(payload.depositBankAccount);
  if (!bankDoc) throw new Error("Selected Deposit Bank Account does not exist");

  const bankOwnerId =
    typeof bankDoc.user === "object" && bankDoc.user !== null && "_id" in bankDoc.user
      ? String((bankDoc.user as any)._id)
      : String(bankDoc.user);

  if (bankOwnerId !== String(userDoc._id)) {
    throw new Error("Selected bank account does not belong to the selected user");
  }

  const amount = round4(Number(payload.amount || 0));
  if (amount <= 0) throw new Error("Amount must be greater than 0");

  const interestMode = payload.interestMode || "none";
  const interestValue = interestMode === "none" ? 0 : round4(Number(payload.interestValue || 0));

  let interestAmount = 0;
  if (interestMode === "percentage") {
    interestAmount = round4((amount * interestValue) / 100);
  } else if (interestMode === "fixed") {
    interestAmount = interestValue;
  }

  const totalPayable = round4(amount + interestAmount);
  const entryDate = payload.date ? new Date(payload.date) : new Date();
  const voucherNo = await generateCashVoucherNo();

  // লোনের টাকা ইউজারের ব্যাংক অ্যাকাউন্টে জমা (+) হবে
  await BanksDetailServices.recordAssetSellDepositIntoBank({
    bankId: bankDoc._id,
    amount,
    date: entryDate,
    note: `Cash Liability Received (${voucherNo}): ${group.groupName} - ${subGroup.subGroupName}`,
  });

  try {
    const created = await CashLiability.create({
      voucherNo,
      date: entryDate,
      liabilityGroup: group._id,
      liabilitySubgroup: subGroup._id,
      depositUser: userDoc._id,
      depositBankAccount: bankDoc._id,
      amount,
      interestMode,
      interestValue,
      interestAmount,
      totalPayable,
      paidAmount: 0,
      dueAmount: totalPayable,
      status: "due",
      notes: payload.notes?.trim() || "",
      payments: [],
      createdBy: requester?.userId ? new mongoose.Types.ObjectId(requester.userId) : null,
    });

    return await populateCashQuery(CashLiability.findById(created._id));
  } catch (err) {
    // রোলব্যাক
    await BanksDetailServices.recordAssetPurchaseOutFromBank({
      bankId: bankDoc._id,
      amount,
      date: new Date(),
      note: `Rollback failed Cash Liability (${voucherNo})`,
    });
    throw err;
  }
};

const getAllCashLiabilitiesFromDB = async (query: Record<string, any> = {}) => {
  const filter: Record<string, any> = {};
  if (query.status && ["due", "partial", "paid"].includes(query.status)) {
    filter.status = query.status;
  } else if (query.onlyUnpaid === "true") {
    filter.status = { $in: ["due", "partial"] };
  }
  if (query.liabilityGroup) filter.liabilityGroup = query.liabilityGroup;
  if (query.liabilitySubgroup) filter.liabilitySubgroup = query.liabilitySubgroup;

  return await populateCashQuery(CashLiability.find(filter).sort({ date: -1, createdAt: -1 }));
};

const payCashLiabilityIntoDB = async (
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
  const doc = await CashLiability.findById(id);
  if (!doc) throw new Error("Cash liability not found");

  if (doc.dueAmount <= 0 && doc.paidAmount >= doc.totalPayable) {
    throw new Error("This cash liability is already fully paid");
  }

  const payAmt = round4(Number(payload.paidAmount || 0));
  if (payAmt <= 0) throw new Error("Payment amount must be greater than 0");
  if (payAmt > round4(doc.dueAmount + 0.0001)) {
    throw new Error(`Payment amount (৳${payAmt}) cannot exceed due amount (৳${doc.dueAmount})`);
  }

  const bankDoc = await BanksDetailModel.findById(payload.bankAccount);
  if (!bankDoc) throw new Error("Selected payment bank account not found");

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
  const paymentVoucherNo = `PAY-CL-${Date.now().toString().slice(-6)}`;

  // ব্যাংক থেকে টাকা মাইনাস (-) হবে
  await BanksDetailServices.recordExpenseOutFromBank({
    bankId: bankDoc._id,
    amount: payAmt,
    date: payDate,
    referenceId: doc._id,
    note: `Cash Liability Payment (${doc.voucherNo} / ${paymentVoucherNo})`,
  });

  const nextPaid = round4(doc.paidAmount + payAmt);
  const nextDue = round4(Math.max(0, doc.totalPayable - nextPaid));

  // ২টি কন্ডিশন চেক: dueAmount === 0 && paidAmount >= totalPayable
  const isFullyPaid = nextDue === 0 && nextPaid >= doc.totalPayable;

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

  await doc.save();
  return await populateCashQuery(CashLiability.findById(doc._id));
};

const reverseCashLiabilityPaymentFromDB = async (liabilityId: string, paymentId: string) => {
  const doc = await CashLiability.findById(liabilityId);
  if (!doc) throw new Error("Cash liability not found");

  const payment = doc.payments.find((p: any) => String(p._id) === String(paymentId));
  if (!payment) throw new Error("Payment record not found");

  await BanksDetailServices.recordAssetSellDepositIntoBank({
    bankId: payment.bankAccount,
    amount: payment.paidAmount,
    date: new Date(),
    referenceId: doc._id,
    note: `Reversed Cash Liability Payment (${payment.paymentVoucherNo})`,
  });

  doc.payments = doc.payments.filter((p: any) => String(p._id) !== String(paymentId));
  const nextPaid = round4(doc.payments.reduce((sum, p) => sum + Number(p.paidAmount || 0), 0));
  const nextDue = round4(Math.max(0, doc.totalPayable - nextPaid));

  doc.paidAmount = nextPaid;
  doc.dueAmount = nextDue;
  doc.status = nextDue === 0 && nextPaid >= doc.totalPayable ? "paid" : nextPaid > 0 ? "partial" : "due";

  await doc.save();
  return await populateCashQuery(CashLiability.findById(doc._id));
};

const deleteCashLiabilityFromDB = async (id: string) => {
  const doc = await CashLiability.findById(id);
  if (!doc) return null;
  if (doc.paidAmount > 0) {
    throw new Error("Cannot delete cash liability with existing payments. Reverse payments first.");
  }

  // জমা হওয়া লোন টাকা ব্যাংক থেকে মাইনাস করে রোলব্যাক
  await BanksDetailServices.recordAssetPurchaseOutFromBank({
    bankId: doc.depositBankAccount,
    amount: doc.amount,
    date: new Date(),
    note: `Deleted Cash Liability (${doc.voucherNo})`,
  });

  return await CashLiability.findByIdAndDelete(id);
};

export const CashLiabilityService = {
  createCashLiabilityIntoDB,
  getAllCashLiabilitiesFromDB,
  payCashLiabilityIntoDB,
  reverseCashLiabilityPaymentFromDB,
  deleteCashLiabilityFromDB,
};