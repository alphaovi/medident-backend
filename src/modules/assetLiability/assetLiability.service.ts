import mongoose from "mongoose";
import { AssetLiability } from "./assetLiability.model.js";
import { Assets } from "../assets/assets.model.js";
import { BanksDetailModel } from "../banksDetail/banksDetail.model.js";
import { BanksDetailServices } from "../banksDetail/banksDetail.service.js";
import { IJwtPayload } from "../user/user.interface.js";

const round4 = (num: number): number => Number(Number(num).toFixed(4));

const isAdminUser = (requester: IJwtPayload) => {
  const role = requester.role?.toLowerCase();
  return role === "admin" || role === "superadmin" || role === "super_admin";
};

export const generateAssetLiabilityVoucherNo = async (): Promise<string> => {
  const year = new Date().getFullYear();
  const count = await AssetLiability.countDocuments();
  return `AL-${year}-${String(count + 1).padStart(4, "0")}-${Date.now()
    .toString()
    .slice(-3)}`;
};

const populateAssetLiabilityQuery = (query: any) =>
  query.populate([
    { path: "assetsGroup", select: "groupName" },
    { path: "assetsSubGroup", select: "subGroupName" },
    {
      path: "assetRecordId",
      select: "assets grandTotalCost paidAmount dueAmount paymentStatus",
    },
    { path: "payments.paidByUser", select: "name email" },
    { path: "payments.bankAccount", select: "bankName accountNo accountName" },
  ]);

const getAllAssetLiabilitiesFromDB = async (query: Record<string, any> = {}) => {
  const filter: Record<string, any> = {};
  if (query.status && ["due", "partial", "paid"].includes(query.status)) {
    filter.status = query.status;
  } else if (query.onlyUnpaid === "true") {
    filter.status = { $in: ["due", "partial"] };
  }
  if (query.assetsGroup) filter.assetsGroup = query.assetsGroup;
  if (query.assetsSubGroup) filter.assetsSubGroup = query.assetsSubGroup;

  return await populateAssetLiabilityQuery(
    AssetLiability.find(filter).sort({ date: -1, createdAt: -1 })
  );
};

const payAssetLiabilityIntoDB = async (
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
  const doc = await AssetLiability.findById(id);
  if (!doc) throw new Error("Asset liability not found");

  if (doc.dueAmount <= 0 && doc.paidAmount >= doc.payableAmount) {
    throw new Error("This asset liability is already fully paid");
  }

  const payAmt = round4(Number(payload.paidAmount || 0));
  if (payAmt <= 0) throw new Error("Payment amount must be greater than 0");
  if (payAmt > round4(doc.dueAmount + 0.0001)) {
    throw new Error(
      `Payment amount (৳${payAmt}) cannot exceed due amount (৳${doc.dueAmount})`
    );
  }

  const bankDoc = await BanksDetailModel.findById(payload.bankAccount);
  if (!bankDoc) throw new Error("Selected bank account not found");

  const bankOwnerId =
    typeof bankDoc.user === "object" &&
    bankDoc.user !== null &&
    "_id" in bankDoc.user
      ? String((bankDoc.user as any)._id)
      : String(bankDoc.user);

  const admin = isAdminUser(requester);

  // Admin না হলে শুধুমাত্র নিজের ব্যাংক অ্যাকাউন্ট থেকেই পেমেন্ট করতে পারবেন
  if (!admin && bankOwnerId !== String(requester.userId)) {
    throw new Error("Forbidden: You can only pay from your own bank account");
  }

  const effectivePayerId = admin
    ? payload.paidByUser || bankOwnerId
    : String(requester.userId);
  if (
    admin &&
    payload.paidByUser &&
    bankOwnerId !== String(payload.paidByUser)
  ) {
    throw new Error(
      "Selected bank account does not belong to the selected payer user"
    );
  }

  const payDate = payload.date ? new Date(payload.date) : new Date();
  const paymentVoucherNo = `PAY-AL-${Date.now().toString().slice(-6)}`;

  await BanksDetailServices.recordAssetLiabilityPaymentOutFromBank({
    bankId: bankDoc._id,
    amount: payAmt,
    date: payDate,
    referenceId: doc._id,
    note: `Asset Liability Installment${
      doc.assetSummary ? `: ${doc.assetSummary}` : ""
    } (${doc.voucherNo} / ${paymentVoucherNo})`,
  });

  const nextPaid = round4(doc.paidAmount + payAmt);
  const nextDue = round4(Math.max(0, doc.payableAmount - nextPaid));
  const isFullyPaid = nextDue === 0 && nextPaid >= doc.payableAmount;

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

  // মূল Assets ডকুমেন্টের paidAmount ও dueAmount সিঙ্ক করা
  if (doc.assetRecordId) {
    const assetDoc = await Assets.findById(doc.assetRecordId);
    if (assetDoc) {
      const totalAssetPaid = round4(doc.downPayment + nextPaid);
      const totalAssetDue = round4(
        Math.max(0, assetDoc.grandTotalCost! - totalAssetPaid)
      );
      assetDoc.paidAmount = totalAssetPaid;
      assetDoc.dueAmount = totalAssetDue;
      assetDoc.paymentStatus =
        totalAssetDue === 0 ? "paid" : totalAssetPaid > 0 ? "partial" : "due";
      await assetDoc.save();
    }
  }

  return await populateAssetLiabilityQuery(AssetLiability.findById(doc._id));
};

const reverseAssetLiabilityPaymentFromDB = async (
  liabilityId: string,
  paymentId: string
) => {
  const doc = await AssetLiability.findById(liabilityId);
  if (!doc) throw new Error("Asset liability not found");

  const payment = doc.payments.find(
    (p: any) => String(p._id) === String(paymentId)
  );
  if (!payment) throw new Error("Payment record not found");

  await BanksDetailServices.recordAssetLiabilityRefundIntoBank({
    bankId: payment.bankAccount,
    amount: payment.paidAmount,
    date: new Date(),
    referenceId: doc._id,
    note: `Reversed Asset Liability Payment${
      doc.assetSummary ? `: ${doc.assetSummary}` : ""
    } (${payment.paymentVoucherNo})`,
  });

  doc.payments = doc.payments.filter(
    (p: any) => String(p._id) !== String(paymentId)
  );
  const nextPaid = round4(
    doc.payments.reduce((sum, p) => sum + Number(p.paidAmount || 0), 0)
  );
  const nextDue = round4(Math.max(0, doc.payableAmount - nextPaid));

  doc.paidAmount = nextPaid;
  doc.dueAmount = nextDue;
  doc.status =
    nextDue === 0 && nextPaid >= doc.payableAmount
      ? "paid"
      : nextPaid > 0
      ? "partial"
      : "due";

  await doc.save();

  if (doc.assetRecordId) {
    const assetDoc = await Assets.findById(doc.assetRecordId);
    if (assetDoc) {
      const totalAssetPaid = round4(doc.downPayment + nextPaid);
      const totalAssetDue = round4(
        Math.max(0, assetDoc.grandTotalCost! - totalAssetPaid)
      );
      assetDoc.paidAmount = totalAssetPaid;
      assetDoc.dueAmount = totalAssetDue;
      assetDoc.paymentStatus =
        totalAssetDue === 0 ? "paid" : totalAssetPaid > 0 ? "partial" : "due";
      await assetDoc.save();
    }
  }

  return await populateAssetLiabilityQuery(AssetLiability.findById(doc._id));
};

export const AssetLiabilityService = {
  getAllAssetLiabilitiesFromDB,
  payAssetLiabilityIntoDB,
  reverseAssetLiabilityPaymentFromDB,
};