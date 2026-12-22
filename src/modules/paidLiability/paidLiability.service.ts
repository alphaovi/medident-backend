import mongoose, { Types } from "mongoose";
import { PaidLiability } from "./paidLiability.model.js";
import { IPaidLiabilityItem } from "./paidLiability.interface.js";
import { AddLiability } from "../addLiability/addLiability.model.js";
import {
  createAutoSyncedExpense,
  round2,
} from "../addLiability/addLiability.service.js";
import { Assets } from "../assets/assets.model.js";
import { UserModel } from "../user/user.model.js";
import { BanksDetailModel } from "../banksDetail/banksDetail.model.js";
import { BanksDetailServices } from "../banksDetail/banksDetail.service.js";
import { ExpenseModel } from "../expense/expense.model.js";
import { IJwtPayload } from "../user/user.interface.js";

const generatePaymentVoucherNo = async (): Promise<string> => {
  const count = await PaidLiability.countDocuments();
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `LPAY-${datePart}-${String(count + 1).padStart(4, "0")}`;
};

const populatePaidLiabilityQuery = (query: any) =>
  query.populate([
    { path: "paidBy", select: "name email role phone" },
    {
      path: "paidFrom",
      select: "bankName accountNo accountName currentBalance user",
    },
    {
      path: "items.liabilityId",
      select:
        "voucherNo liabilityType sourceDetails expenseGroup expenseType assetRecordId principalAmount interestAmount totalPayable paidAmount dueAmount status",
    },
    { path: "items.expenseId", select: "date amount status notes" },
    { path: "createdBy", select: "name email role" },
  ]);

const createPaidLiabilityIntoDB = async (
  payload: Record<string, any>,
  requester?: IJwtPayload
) => {
  const userDoc = await UserModel.findById(payload.paidBy).select("_id name");
  if (!userDoc) throw new Error("Selected user (paidBy) does not exist");

  const bankDoc = await BanksDetailModel.findById(payload.paidFrom);
  if (!bankDoc) throw new Error("Selected bank/cash account does not exist");

  const bankOwnerId =
    typeof bankDoc.user === "object" &&
    bankDoc.user !== null &&
    "_id" in bankDoc.user
      ? String((bankDoc.user as any)._id)
      : String(bankDoc.user);

  if (bankOwnerId !== String(userDoc._id)) {
    throw new Error("Selected bank account does not belong to the selected user");
  }

  const paymentDate = payload.paymentDate
    ? new Date(payload.paymentDate)
    : new Date();
  const paymentVoucherNo = await generatePaymentVoucherNo();

  let totalPrincipalPaid = 0;
  let totalInterestPaid = 0;
  let grandTotalPaid = 0;

  const validatedItems: Array<{
    liabilityDoc: any;
    principalPaid: number;
    interestPaid: number;
    totalPaid: number;
    note: string;
  }> = [];

  for (const rawItem of payload.items || []) {
    const liabilityDoc = await AddLiability.findById(
      rawItem.liabilityId
    ).populate("liabilitySubgroup", "subGroupName");

    if (!liabilityDoc) {
      throw new Error(`Liability not found for ID: ${rawItem.liabilityId}`);
    }
    if (liabilityDoc.status === "paid" || liabilityDoc.dueAmount <= 0) {
      throw new Error(
        `Liability (${liabilityDoc.voucherNo}) is already fully paid.`
      );
    }

    const remPrincipal = round2(
      liabilityDoc.principalAmount - liabilityDoc.paidPrincipal
    );
    const remInterest = round2(
      liabilityDoc.interestAmount - liabilityDoc.paidInterest
    );

    let principalPaid = round2(Number(rawItem.principalPaid || 0));
    let interestPaid = round2(Number(rawItem.interestPaid || 0));

    // যদি একসাথে lump-sum amount পাঠানো হয়
    if (
      principalPaid === 0 &&
      interestPaid === 0 &&
      Number(rawItem.amount || 0) > 0
    ) {
      const lumpSum = round2(Number(rawItem.amount));
      if (lumpSum > liabilityDoc.dueAmount) {
        throw new Error(
          `Payment amount (৳${lumpSum}) exceeds remaining due (৳${liabilityDoc.dueAmount}) for ${liabilityDoc.voucherNo}`
        );
      }
      principalPaid = round2(Math.min(remPrincipal, lumpSum));
      interestPaid = round2(
        Math.min(remInterest, Math.max(0, lumpSum - principalPaid))
      );
    }

    if (principalPaid > remPrincipal) {
      throw new Error(
        `Principal paid (৳${principalPaid}) exceeds remaining principal (৳${remPrincipal}) for ${liabilityDoc.voucherNo}`
      );
    }
    if (interestPaid > remInterest) {
      throw new Error(
        `Interest paid (৳${interestPaid}) exceeds remaining interest (৳${remInterest}) for ${liabilityDoc.voucherNo}`
      );
    }

    const itemTotal = round2(principalPaid + interestPaid);
    if (itemTotal <= 0) {
      throw new Error(
        `Payment amount must be greater than 0 for ${liabilityDoc.voucherNo}`
      );
    }

    totalPrincipalPaid = round2(totalPrincipalPaid + principalPaid);
    totalInterestPaid = round2(totalInterestPaid + interestPaid);
    grandTotalPaid = round2(grandTotalPaid + itemTotal);

    validatedItems.push({
      liabilityDoc,
      principalPaid,
      interestPaid,
      totalPaid: itemTotal,
      note: rawItem.note?.trim() || "",
    });
  }

  // ১. সিলেক্টেড ইউজারের ব্যাংক/ক্যাশ অ্যাকাউন্ট থেকে মোট টাকা মাইনাস (-) হবে
  await BanksDetailServices.recordLiabilityPaymentOutFromBank({
    bankId: bankDoc._id,
    amount: grandTotalPaid,
    date: paymentDate,
    note: `Liability Payment (${paymentVoucherNo})`,
  });

  const createdExpenseIds: Types.ObjectId[] = [];
  const processedItems: IPaidLiabilityItem[] = [];

  try {
    const paidLiabilityId = new mongoose.Types.ObjectId();

    for (const item of validatedItems) {
      const { liabilityDoc, principalPaid, interestPaid, totalPaid, note } = item;

      // ২. স্মার্ট Expense সিঙ্ক:
      // - payable (ভাড়া, বেতন, কারেন্ট বিল, নেট বিল) হলে পুরো পরিশোধিত টাকা Expense-এ যাবে
      // - loan বা asset_due হলে শুধুমাত্র Interest Expense-এ যাবে
      const expenseSyncAmount =
        liabilityDoc.liabilityType === "payable" ? totalPaid : interestPaid;

      let expenseId: Types.ObjectId | null = null;
      if (expenseSyncAmount > 0) {
        const subGroupTitle =
          (liabilityDoc.liabilitySubgroup as any)?.subGroupName ||
          "Bill Payment";

        expenseId = await createAutoSyncedExpense({
          amount: expenseSyncAmount,
          date: paymentDate,
          paidBy: userDoc._id,
          paidFrom: bankDoc._id,
          expenseGroup: liabilityDoc.expenseGroup || null,
          expenseType: liabilityDoc.expenseType || null,
          fallbackGroupName:
            liabilityDoc.liabilityType === "payable"
              ? "Operating Expense"
              : "Financial Expense",
          fallbackTypeName:
            liabilityDoc.liabilityType === "payable"
              ? subGroupTitle
              : "Loan Interest",
          note:
            liabilityDoc.liabilityType === "payable"
              ? `${liabilityDoc.sourceDetails} (${paymentVoucherNo} -> ${liabilityDoc.voucherNo})`
              : `Loan Interest Paid (${paymentVoucherNo} -> ${liabilityDoc.voucherNo})`,
        });

        if (expenseId) createdExpenseIds.push(expenseId);
      }

      // ৩. মূল AddLiability ডকুমেন্ট আপডেট করা
      const nextPaidPrincipal = round2(
        liabilityDoc.paidPrincipal + principalPaid
      );
      const nextPaidInterest = round2(liabilityDoc.paidInterest + interestPaid);
      const nextPaidAmount = round2(liabilityDoc.paidAmount + totalPaid);
      const nextDueAmount = round2(
        Math.max(0, liabilityDoc.totalPayable - nextPaidAmount)
      );
      const nextStatus = nextDueAmount <= 0 ? "paid" : "partial";

      liabilityDoc.paidPrincipal = nextPaidPrincipal;
      liabilityDoc.paidInterest = nextPaidInterest;
      liabilityDoc.paidAmount = nextPaidAmount;
      liabilityDoc.dueAmount = nextDueAmount;
      liabilityDoc.status = nextStatus;
      liabilityDoc.payments.push({
        paidLiabilityId,
        date: paymentDate,
        paidBy: userDoc._id,
        paidFrom: bankDoc._id,
        principalPaid,
        interestPaid,
        amount: totalPaid,
        expenseId,
        note: note || `Paid via ${paymentVoucherNo}`,
      });

      await liabilityDoc.save();

      // ৪. asset_due হলে মূল Assets রেকর্ডেও paidAmount ও dueAmount আপডেট করা
      if (liabilityDoc.assetRecordId && principalPaid > 0) {
        const assetDoc = await Assets.findById(liabilityDoc.assetRecordId);
        if (assetDoc) {
          const nextAssetPaid = round2(
            Math.min(
              Number(assetDoc.grandTotalCost || 0),
              Number(assetDoc.paidAmount || 0) + principalPaid
            )
          );
          const nextAssetDue = round2(
            Math.max(0, Number(assetDoc.grandTotalCost || 0) - nextAssetPaid)
          );
          assetDoc.paidAmount = nextAssetPaid;
          assetDoc.dueAmount = nextAssetDue;
          assetDoc.paymentStatus =
            nextAssetDue <= 0 ? "paid" : nextAssetPaid > 0 ? "partial" : "due";
          await assetDoc.save();
        }
      }

      processedItems.push({
        liabilityId: liabilityDoc._id,
        principalPaid,
        interestPaid,
        totalPaid,
        expenseId,
        note,
      });
    }

    const createdPayment = await PaidLiability.create({
      _id: paidLiabilityId,
      paymentVoucherNo,
      paymentDate,
      paidBy: userDoc._id,
      paidFrom: bankDoc._id,
      items: processedItems,
      totalPrincipalPaid,
      totalInterestPaid,
      grandTotalPaid,
      receiptUrl: payload.receiptUrl?.trim() || "",
      note: payload.note?.trim() || "",
      createdBy: requester?.userId
        ? new mongoose.Types.ObjectId(requester.userId)
        : userDoc._id,
    });

    return await populatePaidLiabilityQuery(
      PaidLiability.findById(createdPayment._id)
    );
  } catch (err) {
    if (createdExpenseIds.length > 0) {
      await ExpenseModel.deleteMany({ _id: { $in: createdExpenseIds } });
    }
    await BanksDetailServices.recordLiabilityDepositIntoBank({
      bankId: bankDoc._id,
      amount: grandTotalPaid,
      date: new Date(),
      note: `Rollback failed payment (${paymentVoucherNo})`,
    });
    throw err;
  }
};

const getAllPaidLiabilitiesFromDB = async (
  query: Record<string, unknown> = {}
) => {
  const filter: Record<string, unknown> = {};

  if (typeof query.paidBy === "string" && mongoose.isValidObjectId(query.paidBy)) {
    filter.paidBy = query.paidBy;
  }
  if (
    typeof query.paidFrom === "string" &&
    mongoose.isValidObjectId(query.paidFrom)
  ) {
    filter.paidFrom = query.paidFrom;
  }
  if (query.fromDate || query.toDate) {
    filter.paymentDate = {};
    if (query.fromDate)
      (filter.paymentDate as any).$gte = new Date(String(query.fromDate));
    if (query.toDate) {
      const end = new Date(String(query.toDate));
      end.setHours(23, 59, 59, 999);
      (filter.paymentDate as any).$lte = end;
    }
  }
  if (typeof query.searchTerm === "string" && query.searchTerm.trim()) {
    const regex = { $regex: query.searchTerm.trim(), $options: "i" };
    filter.$or = [{ paymentVoucherNo: regex }, { note: regex }];
  }

  return await populatePaidLiabilityQuery(
    PaidLiability.find(filter).sort({ paymentDate: -1, createdAt: -1 })
  );
};

const getSinglePaidLiabilityFromDB = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return await populatePaidLiabilityQuery(PaidLiability.findById(id));
};

const updatePaidLiabilityIntoDB = async (
  id: string,
  payload: Record<string, any>
) => {
  const existing = await PaidLiability.findById(id);
  if (!existing) return null;

  const updateDoc: Record<string, any> = {};
  if (payload.paymentDate) updateDoc.paymentDate = new Date(payload.paymentDate);
  if (payload.receiptUrl !== undefined)
    updateDoc.receiptUrl = payload.receiptUrl.trim();
  if (payload.note !== undefined) updateDoc.note = payload.note.trim();

  return await populatePaidLiabilityQuery(
    PaidLiability.findByIdAndUpdate(id, updateDoc, {
      new: true,
      runValidators: true,
    })
  );
};

const deletePaidLiabilityFromDB = async (id: string) => {
  const existing = await PaidLiability.findById(id);
  if (!existing) return null;

  for (const item of existing.items) {
    // অটো তৈরি হওয়া Expense ডিলিট করা
    if (item.expenseId) {
      await ExpenseModel.findByIdAndDelete(item.expenseId);
    }

    const liabilityDoc = await AddLiability.findById(item.liabilityId);
    if (liabilityDoc) {
      liabilityDoc.paidPrincipal = round2(
        Math.max(0, liabilityDoc.paidPrincipal - item.principalPaid)
      );
      liabilityDoc.paidInterest = round2(
        Math.max(0, liabilityDoc.paidInterest - item.interestPaid)
      );
      liabilityDoc.paidAmount = round2(
        Math.max(0, liabilityDoc.paidAmount - item.totalPaid)
      );
      liabilityDoc.dueAmount = round2(
        Math.max(0, liabilityDoc.totalPayable - liabilityDoc.paidAmount)
      );
      liabilityDoc.status =
        liabilityDoc.dueAmount <= 0
          ? "paid"
          : liabilityDoc.paidAmount > 0
          ? "partial"
          : "due";

      liabilityDoc.payments = liabilityDoc.payments.filter(
        (p) => String(p.paidLiabilityId) !== String(existing._id)
      );
      await liabilityDoc.save();

      // Asset রেকর্ডেরও paidAmount ও dueAmount রিভার্স করা
      if (liabilityDoc.assetRecordId && item.principalPaid > 0) {
        const assetDoc = await Assets.findById(liabilityDoc.assetRecordId);
        if (assetDoc) {
          const nextAssetPaid = round2(
            Math.max(0, Number(assetDoc.paidAmount || 0) - item.principalPaid)
          );
          const nextAssetDue = round2(
            Math.max(0, Number(assetDoc.grandTotalCost || 0) - nextAssetPaid)
          );
          assetDoc.paidAmount = nextAssetPaid;
          assetDoc.dueAmount = nextAssetDue;
          assetDoc.paymentStatus =
            nextAssetDue <= 0 ? "paid" : nextAssetPaid > 0 ? "partial" : "due";
          await assetDoc.save();
        }
      }
    }
  }

  // ব্যাংক অ্যাকাউন্টে টাকা ফেরত (+) দেওয়া
  if (existing.paidFrom && existing.grandTotalPaid > 0) {
    await BanksDetailServices.recordLiabilityDepositIntoBank({
      bankId: existing.paidFrom,
      amount: existing.grandTotalPaid,
      date: new Date(),
      referenceId: existing._id,
      note: `Deleted payment reversal (${existing.paymentVoucherNo})`,
    });
  }

  return await PaidLiability.findByIdAndDelete(id);
};

export const PaidLiabilityService = {
  createPaidLiabilityIntoDB,
  getAllPaidLiabilitiesFromDB,
  getSinglePaidLiabilityFromDB,
  updatePaidLiabilityIntoDB,
  deletePaidLiabilityFromDB,
};