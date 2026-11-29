import mongoose from "mongoose";
import { AddLiability } from "../addLiability/addLiability.model.js";
import { round2 } from "../addLiability/addLiability.service.js";
import { RecurringLiabilityService } from "../recurringLiability/recurringLiability.service.js";
import {
  ILiabilityListResponse,
  ILiabilitySummary,
} from "./liabilityList.interface.js";

const buildFilterQuery = (query: Record<string, unknown> = {}) => {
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
  } else if (query.onlyDue === "true" || query.onlyDue === true) {
    filter.status = { $in: ["due", "partial"] };
  }

  if (typeof query.liabilitySource === "string" && query.liabilitySource.trim()) {
    filter.liabilitySource = query.liabilitySource.trim();
  }

  if (query.fromDate || query.toDate) {
    filter.date = {};
    if (query.fromDate)
      (filter.date as any).$gte = new Date(String(query.fromDate));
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

  return filter;
};

const calculateSummary = (records: any[]): ILiabilitySummary => {
  let totalPrincipal = 0;
  let totalInterest = 0;
  let grandTotalPayable = 0;
  let totalPaidPrincipal = 0;
  let totalPaidInterest = 0;
  let grandTotalPaid = 0;
  let grandTotalDue = 0;
  let loanDue = 0;
  let payableDue = 0;
  let assetDue = 0;

  for (const item of records) {
    const due = Number(item.dueAmount || 0);
    totalPrincipal = round2(totalPrincipal + Number(item.principalAmount || 0));
    totalInterest = round2(totalInterest + Number(item.interestAmount || 0));
    grandTotalPayable = round2(
      grandTotalPayable + Number(item.totalPayable || 0)
    );
    totalPaidPrincipal = round2(
      totalPaidPrincipal + Number(item.paidPrincipal || 0)
    );
    totalPaidInterest = round2(
      totalPaidInterest + Number(item.paidInterest || 0)
    );
    grandTotalPaid = round2(grandTotalPaid + Number(item.paidAmount || 0));
    grandTotalDue = round2(grandTotalDue + due);

    if (item.liabilityType === "loan") {
      loanDue = round2(loanDue + due);
    } else if (item.liabilityType === "payable") {
      payableDue = round2(payableDue + due);
    } else if (item.liabilityType === "asset_due") {
      assetDue = round2(assetDue + due);
    }
  }

  return {
    totalCount: records.length,
    totalPrincipal,
    totalInterest,
    grandTotalPayable,
    totalPaidPrincipal,
    totalPaidInterest,
    grandTotalPaid,
    grandTotalDue,
    loanDue,
    payableDue,
    assetDue,
  };
};

const getLiabilityListWithSummaryFromDB = async (
  query: Record<string, unknown> = {}
): Promise<ILiabilityListResponse> => {
  // লিস্ট লোড করার সময় চলমান মাসের কোনো মাসিক বিল (ভাড়া, বেতন, নেট, কারেন্ট) বাকি থাকলে অটো জেনারেট হবে
  await RecurringLiabilityService.generateDueRecurringLiabilitiesForCurrentMonth();

  const filter = buildFilterQuery(query);

  const records = await AddLiability.find(filter)
    .populate([
      { path: "liabilityGroup", select: "groupName isActive" },
      { path: "liabilitySubgroup", select: "subGroupName groupId isActive" },
      { path: "user", select: "name email role phone" },
      {
        path: "bankAccount",
        select: "bankName accountNo accountName currentBalance",
      },
      { path: "expenseGroup", select: "expenseGroupName isActive" },
      { path: "expenseType", select: "expenseTypeName isActive" },
      {
        path: "assetRecordId",
        select: "assetsGroup assetsSubGroup grandTotalCost paidAmount dueAmount paymentStatus",
      },
      { path: "payments.paidBy", select: "name email" },
      { path: "payments.paidFrom", select: "bankName accountNo accountName" },
    ])
    .sort({ date: -1, createdAt: -1 });

  const summary = calculateSummary(records);

  return {
    summary,
    records,
  };
};

const getDueLiabilitiesForPaymentFromDB = async (
  query: Record<string, unknown> = {}
) => {
  await RecurringLiabilityService.generateDueRecurringLiabilitiesForCurrentMonth();

  const filter: Record<string, unknown> = {
    status: { $in: ["due", "partial"] },
    dueAmount: { $gt: 0 },
  };

  if (typeof query.user === "string" && mongoose.isValidObjectId(query.user)) {
    filter.user = query.user;
  }

  if (
    typeof query.liabilityType === "string" &&
    ["loan", "payable", "asset_due"].includes(query.liabilityType)
  ) {
    filter.liabilityType = query.liabilityType;
  }

  return await AddLiability.find(filter)
    .populate([
      { path: "liabilityGroup", select: "groupName" },
      { path: "liabilitySubgroup", select: "subGroupName" },
      { path: "user", select: "name email" },
      { path: "bankAccount", select: "bankName accountNo accountName" },
      { path: "expenseGroup", select: "expenseGroupName" },
      { path: "expenseType", select: "expenseTypeName" },
    ])
    .sort({ date: 1 });
};

const getSingleLiabilityLedgerFromDB = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) return null;

  return await AddLiability.findById(id).populate([
    { path: "liabilityGroup", select: "groupName description" },
    { path: "liabilitySubgroup", select: "subGroupName description" },
    { path: "user", select: "name email role phone" },
    {
      path: "bankAccount",
      select: "bankName accountNo accountName currentBalance",
    },
    { path: "expenseGroup", select: "expenseGroupName" },
    { path: "expenseType", select: "expenseTypeName" },
    {
      path: "assetRecordId",
      select:
        "assetsGroup assetsSubGroup grandTotalCost paidAmount dueAmount paymentStatus assets",
    },
    { path: "payments.paidBy", select: "name email" },
    { path: "payments.paidFrom", select: "bankName accountNo accountName" },
    { path: "payments.expenseId", select: "date amount status notes" },
  ]);
};

export const LiabilityListService = {
  getLiabilityListWithSummaryFromDB,
  getDueLiabilitiesForPaymentFromDB,
  getSingleLiabilityLedgerFromDB,
};