import mongoose, { Types } from "mongoose";
import { AddLiability } from "./addLiability.model.js";
import {
  TInterestMode,
  TLiabilityStatus,
  TLiabilityType,
} from "./addLiability.interface.js";
import { LiabilityGroup } from "../liabilityGroup/liabilityGroup.model.js";
import { LiabilitySubgroup } from "../liabilitySubgroup/liabilitySubgroup.model.js";
import { LiabilitySource } from "../liabilitySource/liabilitySource.model.js";
import { UserModel } from "../user/user.model.js";
import { BanksDetailModel } from "../banksDetail/banksDetail.model.js";
import { BanksDetailServices } from "../banksDetail/banksDetail.service.js";
import { ExpenseGroupModel } from "../expenseGroup/expenseGroup.model.js";
import { ExpenseTypeModel } from "../expenseType/expenseType.model.js";
import { ExpenseModel } from "../expense/expense.model.js";
import { Assets } from "../assets/assets.model.js";
import { IJwtPayload } from "../user/user.interface.js";

export const round2 = (num: number): number => Number(Number(num).toFixed(2));

export const generateLiabilityVoucherNo = async (): Promise<string> => {
  const count = await AddLiability.countDocuments();
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `LIB-${datePart}-${String(count + 1).padStart(4, "0")}`;
};

// ExpenseModel-এর সাথে সামঞ্জস্য রেখে অটোমেটিক Approved Expense তৈরির হেল্পার
// (ব্যাংক ব্যালেন্স ইতিমধ্যে PaidLiability থেকে কাটা হয়েছে, তাই ডাবল টাকা কাটবে না)
export const createAutoSyncedExpense = async (params: {
  amount: number;
  date: Date;
  paidBy: Types.ObjectId | string;
  paidFrom: Types.ObjectId | string;
  expenseGroup?: Types.ObjectId | string | null;
  expenseType?: Types.ObjectId | string | null;
  fallbackGroupName: string;
  fallbackTypeName: string;
  note: string;
}): Promise<Types.ObjectId | null> => {
  const expAmt = round2(Number(params.amount || 0));
  if (expAmt <= 0) return null;

  let finalGroupId: Types.ObjectId | null = null;
  let finalTypeId: Types.ObjectId | null = null;

  if (
    params.expenseGroup &&
    params.expenseType &&
    mongoose.isValidObjectId(String(params.expenseGroup)) &&
    mongoose.isValidObjectId(String(params.expenseType))
  ) {
    finalGroupId = new mongoose.Types.ObjectId(String(params.expenseGroup));
    finalTypeId = new mongoose.Types.ObjectId(String(params.expenseType));
  } else {
    const groupDoc = await ExpenseGroupModel.findOneAndUpdate(
      { expenseGroupName: params.fallbackGroupName },
      {
        $setOnInsert: {
          expenseGroupName: params.fallbackGroupName,
          isActive: true,
          isDeleted: false,
        },
      },
      { upsert: true, new: true }
    );

    const typeDoc = await ExpenseTypeModel.findOneAndUpdate(
      {
        expenseTypeGroup: groupDoc._id,
        expenseTypeName: params.fallbackTypeName,
      },
      {
        $setOnInsert: {
          expenseTypeGroup: groupDoc._id,
          expenseTypeName: params.fallbackTypeName,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );

    finalGroupId = groupDoc._id;
    finalTypeId = typeDoc._id;
  }

  const createdExpense = await ExpenseModel.create({
    date: params.date,
    expenseGroup: finalGroupId,
    expenseType: finalTypeId,
    paidBy: new mongoose.Types.ObjectId(String(params.paidBy)),
    paidFrom: new mongoose.Types.ObjectId(String(params.paidFrom)),
    amount: expAmt,
    notes: params.note,
    status: "approve",
    approvedBy: new mongoose.Types.ObjectId(String(params.paidBy)),
    approvedAt: new Date(),
  });

  return createdExpense._id;
};

const calculateInterestAmount = (
  principal: number,
  mode: TInterestMode,
  value: number
): number => {
  if (mode === "percentage") {
    return round2((principal * Math.max(0, value)) / 100);
  }
  if (mode === "fixed") {
    return round2(Math.max(0, value));
  }
  return 0;
};

const populateAddLiabilityQuery = (query: any) =>
  query.populate([
    { path: "liabilityGroup", select: "groupName isActive" },
    { path: "liabilitySubgroup", select: "subGroupName groupId isActive" },
    { path: "liabilitySource", select: "sourceName description isActive" },
    { path: "user", select: "name email role phone" },
    {
      path: "bankAccount",
      select: "bankName accountNo accountName currentBalance user",
    },
    { path: "expenseGroup", select: "expenseGroupName isActive" },
    { path: "expenseType", select: "expenseTypeName isActive" },
    {
      path: "assetRecordId",
      select:
        "assetsGroup assetsSubGroup grandTotalCost paidAmount dueAmount paymentStatus assets",
    },
    { path: "interestLogs.addedBy", select: "name email" },
    { path: "payments.paidBy", select: "name email" },
    {
      path: "payments.paidFrom",
      select: "bankName accountNo accountName currentBalance",
    },
    { path: "createdBy", select: "name email role" },
  ]);

// ইউজার সিলেক্ট করলে ওই ইউজারের অধীনের সব ব্যাংক/ক্যাশ অ্যাকাউন্ট লোড করার ফাংশন
const getUserBankAccountsFromDB = async (userId: string) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new Error("Invalid user ID");
  }
  return await BanksDetailModel.find({
    user: userId,
    isActive: { $ne: false },
  })
    .populate("user", "name email role")
    .sort({ createdAt: -1 });
};

const validateUserAndBankOwnership = async (
  userId: unknown,
  bankId: unknown,
  required = false
) => {
  if (!userId || !mongoose.isValidObjectId(String(userId))) {
    throw new Error("Valid user is required");
  }
  const userDoc = await UserModel.findById(userId).select("_id name");
  if (!userDoc) {
    throw new Error("Selected user does not exist");
  }

  if (!bankId) {
    if (required) {
      throw new Error("Bank/Cash account is required for this transaction");
    }
    return { userDoc, bankDoc: null };
  }

  if (!mongoose.isValidObjectId(String(bankId))) {
    throw new Error("Invalid bank/cash account ID");
  }

  const bankDoc = await BanksDetailModel.findById(bankId);
  if (!bankDoc) {
    throw new Error("Selected bank/cash account does not exist");
  }

  const bankOwnerId =
    typeof bankDoc.user === "object" &&
    bankDoc.user !== null &&
    "_id" in bankDoc.user
      ? String((bankDoc.user as any)._id)
      : String(bankDoc.user);

  if (bankOwnerId !== String(userDoc._id)) {
    throw new Error("Selected bank account does not belong to the selected user");
  }

  return { userDoc, bankDoc };
};

const validateExpenseGroupAndType = async (
  expenseGroupId?: unknown,
  expenseTypeId?: unknown
) => {
  if (!expenseGroupId && !expenseTypeId) return;

  if (!expenseGroupId || !expenseTypeId) {
    throw new Error(
      "Both Expense Group and Expense Type must be selected together"
    );
  }

  const groupDoc = await ExpenseGroupModel.findOne({
    _id: expenseGroupId,
    isDeleted: { $ne: true },
  });
  if (!groupDoc) {
    throw new Error("Selected Expense Group does not exist");
  }

  const typeDoc = await ExpenseTypeModel.findById(expenseTypeId);
  if (!typeDoc) {
    throw new Error("Selected Expense Type does not exist");
  }

  if (String(typeDoc.expenseTypeGroup) !== String(groupDoc._id)) {
    throw new Error(
      "Selected Expense Type does not belong to the selected Expense Group"
    );
  }
};

const createAddLiabilityIntoDB = async (
  payload: Record<string, any>,
  requester?: IJwtPayload
) => {
  const groupDoc = await LiabilityGroup.findById(payload.liabilityGroup);
  if (!groupDoc) throw new Error("Referenced Liability Group does not exist");

  const subgroupDoc = await LiabilitySubgroup.findById(payload.liabilitySubgroup);
  if (!subgroupDoc) {
    throw new Error("Referenced Liability Sub-Group does not exist");
  }
  if (String(subgroupDoc.groupId) !== String(groupDoc._id)) {
    throw new Error("Selected Sub-Group does not belong to the selected Group");
  }

  const sourceDoc = await LiabilitySource.findById(payload.liabilitySource);
  if (!sourceDoc) {
    throw new Error("Referenced Liability Source does not exist");
  }

  const liabilityType: TLiabilityType =
    payload.liabilityType === "asset_due"
      ? "asset_due"
      : payload.liabilityType === "payable"
      ? "payable"
      : "loan";

  if (liabilityType === "payable") {
    await validateExpenseGroupAndType(
      payload.expenseGroup,
      payload.expenseType
    );
  }

  // loan হলে সিলেক্টেড ব্যাংক অ্যাকাউন্টে নগদ টাকা প্লাস (+) হবে
  const isCashOrBankInflow =
    liabilityType === "loan" && Boolean(payload.bankAccount);

  const { userDoc, bankDoc } = await validateUserAndBankOwnership(
    payload.user,
    payload.bankAccount,
    liabilityType === "loan"
  );

  const principalAmount = round2(Number(payload.principalAmount));
  const interestMode: TInterestMode = payload.interestMode || "none";
  const interestValue = round2(Number(payload.interestValue || 0));
  const interestAmount = calculateInterestAmount(
    principalAmount,
    interestMode,
    interestValue
  );
  const totalPayable = round2(principalAmount + interestAmount);

  const entryDate = payload.date ? new Date(payload.date) : new Date();
  const voucherNo = await generateLiabilityVoucherNo();

  const initialStatus: TLiabilityStatus = payload.initialStatus || "due";
  let paidPrincipal = 0;
  let paidInterest = 0;

  if (initialStatus === "paid") {
    paidPrincipal = principalAmount;
    paidInterest = interestAmount;
  } else if (initialStatus === "partial") {
    paidPrincipal = round2(
      Math.min(principalAmount, Number(payload.initialPaidPrincipal || 0))
    );
    paidInterest = round2(
      Math.min(interestAmount, Number(payload.initialPaidInterest || 0))
    );
  }

  const initialTotalPaid = round2(paidPrincipal + paidInterest);
  const payFromBankId = payload.paidFromBank || payload.bankAccount;

  if (initialTotalPaid > 0 && !payFromBankId) {
    throw new Error("Please select a bank/cash account to deduct the paid amount");
  }

  if (initialTotalPaid > 0 && payFromBankId) {
    await validateUserAndBankOwnership(userDoc._id, payFromBankId, true);
  }

  // ১. নগদ/ব্যাংক লোন হলে সিলেক্টেড ইউজারের ব্যাংক অ্যাকাউন্টে মূল টাকা (+) যোগ হবে
  if (isCashOrBankInflow && bankDoc && principalAmount > 0) {
    await BanksDetailServices.recordLiabilityDepositIntoBank({
      bankId: bankDoc._id,
      amount: principalAmount,
      date: entryDate,
      note: `Liability Received (${voucherNo}) - ${sourceDoc.sourceName} (${payload.sourceDetails})`,
    });
  }

  let autoExpenseId: Types.ObjectId | null = null;
  const initialPaymentLogs: any[] = [];
  const initialInterestLogs: any[] = [];

  if (interestAmount > 0) {
    initialInterestLogs.push({
      date: entryDate,
      amount: interestAmount,
      note: `Initial interest (${interestMode}) on liability creation`,
      addedBy: requester?.userId
        ? new mongoose.Types.ObjectId(requester.userId)
        : userDoc._id,
    });
  }

  try {
    if (initialTotalPaid > 0 && payFromBankId) {
      await BanksDetailServices.recordLiabilityPaymentOutFromBank({
        bankId: payFromBankId,
        amount: initialTotalPaid,
        date: entryDate,
        note: `Initial Liability Payment (${voucherNo})`,
      });

      // বকেয়া বিল (payable) হলে পুরো পরিশোধিত টাকা Expense-এ যাবে; আর লোন হলে শুধু Interest Expense-এ যাবে
      const expenseSyncAmount =
        liabilityType === "payable" ? initialTotalPaid : paidInterest;

      if (expenseSyncAmount > 0) {
        autoExpenseId = await createAutoSyncedExpense({
          amount: expenseSyncAmount,
          date: entryDate,
          paidBy: userDoc._id,
          paidFrom: payFromBankId,
          expenseGroup: payload.expenseGroup || null,
          expenseType: payload.expenseType || null,
          fallbackGroupName:
            liabilityType === "payable"
              ? "Operating Expense"
              : "Financial Expense",
          fallbackTypeName:
            liabilityType === "payable"
              ? subgroupDoc.subGroupName
              : "Loan Interest",
          note: `Auto Expense for ${voucherNo} - ${sourceDoc.sourceName} (${payload.sourceDetails})`,
        });
      }

      initialPaymentLogs.push({
        date: entryDate,
        paidBy: userDoc._id,
        paidFrom: payFromBankId,
        principalPaid: paidPrincipal,
        interestPaid: paidInterest,
        amount: initialTotalPaid,
        expenseId: autoExpenseId,
        note: "Initial payment on liability creation",
      });
    }

    const dueAmount = round2(Math.max(0, totalPayable - initialTotalPaid));
    const finalStatus: TLiabilityStatus =
      dueAmount <= 0 ? "paid" : initialTotalPaid > 0 ? "partial" : "due";

    const created = await AddLiability.create({
      voucherNo,
      date: entryDate,
      liabilityGroup: groupDoc._id,
      liabilitySubgroup: subgroupDoc._id,
      liabilityType,
      liabilitySource: sourceDoc._id,
      sourceDetails: payload.sourceDetails.trim(),
      user: userDoc._id,
      bankAccount: bankDoc ? bankDoc._id : null,
      expenseGroup: payload.expenseGroup || null,
      expenseType: payload.expenseType || null,
      assetRecordId: payload.assetRecordId || null,
      principalAmount,
      interestMode,
      interestValue,
      interestAmount,
      totalPayable,
      paidPrincipal,
      paidInterest,
      paidAmount: initialTotalPaid,
      dueAmount,
      status: finalStatus,
      note: payload.note?.trim() || "",
      interestLogs: initialInterestLogs,
      payments: initialPaymentLogs,
      createdBy: requester?.userId
        ? new mongoose.Types.ObjectId(requester.userId)
        : userDoc._id,
    });

    return await populateAddLiabilityQuery(AddLiability.findById(created._id));
  } catch (err) {
    if (autoExpenseId) {
      await ExpenseModel.findByIdAndDelete(autoExpenseId);
    }
    if (initialTotalPaid > 0 && payFromBankId) {
      await BanksDetailServices.recordLiabilityDepositIntoBank({
        bankId: payFromBankId,
        amount: initialTotalPaid,
        date: new Date(),
        note: `Rollback initial payment for ${voucherNo}`,
      });
    }
    if (isCashOrBankInflow && bankDoc && principalAmount > 0) {
      await BanksDetailServices.recordLiabilityPaymentOutFromBank({
        bankId: bankDoc._id,
        amount: principalAmount,
        date: new Date(),
        note: `Rollback loan deposit for ${voucherNo}`,
      });
    }
    throw err;
  }
};

// পরবর্তীতে ব্যাংকের চার্জ করা ইন্টারেস্ট যোগ করার ফাংশন (Add / Charge Bank Interest)
const addInterestToLiabilityIntoDB = async (
  id: string,
  payload: { amount: number; date?: string | Date; note?: string },
  requester?: IJwtPayload
) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new Error("Invalid Liability ID");
  }

  const existing = await AddLiability.findById(id);
  if (!existing) return null;

  const addedInterest = round2(Number(payload.amount || 0));
  if (addedInterest <= 0) {
    throw new Error("Interest amount must be greater than 0");
  }

  const chargeDate = payload.date ? new Date(payload.date) : new Date();

  const nextInterestAmount = round2(existing.interestAmount + addedInterest);
  const nextTotalPayable = round2(existing.totalPayable + addedInterest);
  const nextDueAmount = round2(
    Math.max(0, nextTotalPayable - existing.paidAmount)
  );
  const nextStatus: TLiabilityStatus =
    nextDueAmount <= 0 ? "paid" : existing.paidAmount > 0 ? "partial" : "due";

  existing.interestAmount = nextInterestAmount;
  existing.totalPayable = nextTotalPayable;
  existing.dueAmount = nextDueAmount;
  existing.status = nextStatus;

  existing.interestLogs.push({
    date: chargeDate,
    amount: addedInterest,
    note: payload.note?.trim() || "Bank interest charged",
    addedBy: requester?.userId
      ? new mongoose.Types.ObjectId(requester.userId)
      : existing.user,
  });

  await existing.save();

  return await populateAddLiabilityQuery(AddLiability.findById(existing._id));
};

const getAllAddLiabilitiesFromDB = async (query: Record<string, unknown> = {}) => {
  const filter: Record<string, unknown> = {};

  if (typeof query.user === "string" && mongoose.isValidObjectId(query.user)) {
    filter.user = query.user;
  }
  if (
    typeof query.bankAccount === "string" &&
    mongoose.isValidObjectId(query.bankAccount)
  ) {
    filter.bankAccount = query.bankAccount;
  }
  if (
    typeof query.liabilityGroup === "string" &&
    mongoose.isValidObjectId(query.liabilityGroup)
  ) {
    filter.liabilityGroup = query.liabilityGroup;
  }
  if (
    typeof query.liabilitySubgroup === "string" &&
    mongoose.isValidObjectId(query.liabilitySubgroup)
  ) {
    filter.liabilitySubgroup = query.liabilitySubgroup;
  }
  if (
    typeof query.liabilitySource === "string" &&
    mongoose.isValidObjectId(query.liabilitySource)
  ) {
    filter.liabilitySource = query.liabilitySource;
  }
  if (
    typeof query.liabilityType === "string" &&
    ["loan", "payable", "asset_due"].includes(query.liabilityType)
  ) {
    filter.liabilityType = query.liabilityType;
  }
  if (
    typeof query.status === "string" &&
    ["due", "partial", "paid"].includes(query.status)
  ) {
    filter.status = query.status;
  }
  if (query.fromDate || query.toDate) {
    filter.date = {};
    if (query.fromDate) (filter.date as any).$gte = new Date(String(query.fromDate));
    if (query.toDate) {
      const end = new Date(String(query.toDate));
      end.setHours(23, 59, 59, 999);
      (filter.date as any).$lte = end;
    }
  }
  if (typeof query.searchTerm === "string" && query.searchTerm.trim()) {
    const regex = { $regex: query.searchTerm.trim(), $options: "i" };
    filter.$or = [{ voucherNo: regex }, { sourceDetails: regex }, { note: regex }];
  }

  return await populateAddLiabilityQuery(
    AddLiability.find(filter).sort({ date: -1, createdAt: -1 })
  );
};

const getSingleAddLiabilityFromDB = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return await populateAddLiabilityQuery(AddLiability.findById(id));
};

const updateAddLiabilityIntoDB = async (
  id: string,
  payload: Record<string, any>
) => {
  const existing = await AddLiability.findById(id);
  if (!existing) return null;

  const updateDoc: Record<string, any> = {};

  if (payload.date) updateDoc.date = new Date(payload.date);
  if (payload.liabilityGroup) updateDoc.liabilityGroup = payload.liabilityGroup;
  if (payload.liabilitySubgroup)
    updateDoc.liabilitySubgroup = payload.liabilitySubgroup;
  if (payload.liabilitySource) {
    const sourceDoc = await LiabilitySource.findById(payload.liabilitySource);
    if (!sourceDoc) {
      throw new Error("Referenced Liability Source does not exist");
    }
    updateDoc.liabilitySource = sourceDoc._id;
  }
  if (payload.sourceDetails)
    updateDoc.sourceDetails = payload.sourceDetails.trim();
  if (payload.note !== undefined) updateDoc.note = payload.note.trim();

  if (payload.expenseGroup !== undefined || payload.expenseType !== undefined) {
    const nextExpGrp =
      payload.expenseGroup !== undefined
        ? payload.expenseGroup
        : existing.expenseGroup;
    const nextExpType =
      payload.expenseType !== undefined
        ? payload.expenseType
        : existing.expenseType;
    await validateExpenseGroupAndType(nextExpGrp, nextExpType);
    updateDoc.expenseGroup = nextExpGrp || null;
    updateDoc.expenseType = nextExpType || null;
  }

  // কারেন্ট বিলের মতো অটো-জেনারেটেড বিলে টাকার অঙ্ক পরে বসালে বা আপডেট করলে
  const nextPrincipal =
    payload.principalAmount !== undefined
      ? round2(Number(payload.principalAmount))
      : existing.principalAmount;

  if (
    payload.principalAmount !== undefined &&
    existing.liabilityType === "loan" &&
    existing.paidAmount > 0
  ) {
    throw new Error(
      "Cannot change loan principal amount after payments have already been recorded"
    );
  }

  if (
    payload.principalAmount !== undefined ||
    payload.interestMode !== undefined ||
    payload.interestValue !== undefined
  ) {
    const nextMode: TInterestMode = payload.interestMode ?? existing.interestMode;
    const nextVal =
      payload.interestValue !== undefined
        ? round2(Number(payload.interestValue))
        : existing.interestValue;
    const nextInterestAmt = calculateInterestAmount(
      nextPrincipal,
      nextMode,
      nextVal
    );
    const nextTotalPayable = round2(nextPrincipal + nextInterestAmt);

    if (nextTotalPayable < existing.paidAmount) {
      throw new Error(
        `New total payable (৳${nextTotalPayable}) cannot be less than already paid amount (৳${existing.paidAmount})`
      );
    }

    const nextDue = round2(nextTotalPayable - existing.paidAmount);
    updateDoc.principalAmount = nextPrincipal;
    updateDoc.interestMode = nextMode;
    updateDoc.interestValue = nextVal;
    updateDoc.interestAmount = nextInterestAmt;
    updateDoc.totalPayable = nextTotalPayable;
    updateDoc.dueAmount = nextDue;
    updateDoc.status =
      nextDue <= 0 ? "paid" : existing.paidAmount > 0 ? "partial" : "due";
  }

  return await populateAddLiabilityQuery(
    AddLiability.findByIdAndUpdate(id, updateDoc, {
      new: true,
      runValidators: true,
    })
  );
};

const deleteAddLiabilityFromDB = async (id: string) => {
  const existing = await AddLiability.findById(id);
  if (!existing) return null;

  if (existing.paidAmount > 0) {
    throw new Error(
      "Cannot delete a liability that already has payments. Delete the payment records first."
    );
  }

  if (existing.assetRecordId) {
    const assetDoc = await Assets.findById(existing.assetRecordId);
    if (assetDoc) {
      assetDoc.linkedLiabilityId = null;
      await assetDoc.save();
    }
  }

  if (
    existing.liabilityType === "loan" &&
    existing.bankAccount &&
    existing.principalAmount > 0
  ) {
    await BanksDetailServices.recordLiabilityPaymentOutFromBank({
      bankId: existing.bankAccount,
      amount: existing.principalAmount,
      date: new Date(),
      referenceId: existing._id,
      note: `Deleted liability reversal (${existing.voucherNo})`,
    });
  }

  return await AddLiability.findByIdAndDelete(id);
};

export const AddLiabilityService = {
  getUserBankAccountsFromDB,
  createAddLiabilityIntoDB,
  addInterestToLiabilityIntoDB,
  getAllAddLiabilitiesFromDB,
  getSingleAddLiabilityFromDB,
  updateAddLiabilityIntoDB,
  deleteAddLiabilityFromDB,
};