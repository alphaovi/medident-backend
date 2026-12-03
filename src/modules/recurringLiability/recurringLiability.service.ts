import mongoose from "mongoose";
import { RecurringLiability } from "./recurringLiability.model.js";
import { AddLiability } from "../addLiability/addLiability.model.js";
import { LiabilitySource } from "../liabilitySource/liabilitySource.model.js";
import {
  generateLiabilityVoucherNo,
  round2,
} from "../addLiability/addLiability.service.js";
import { IJwtPayload } from "../user/user.interface.js";

const populateRecurringQuery = (query: any) =>
  query.populate([
    { path: "liabilityGroup", select: "groupName isActive" },
    { path: "liabilitySubgroup", select: "subGroupName groupId isActive" },
    { path: "liabilitySource", select: "sourceName description isActive" },
    { path: "user", select: "name email role phone" },
    { path: "expenseGroup", select: "expenseGroupName isActive" },
    { path: "expenseType", select: "expenseTypeName isActive" },
    { path: "createdBy", select: "name email role" },
  ]);

const getCurrentYearMonth = (date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
};

// চলমান মাসের জন্য যেসব অটো-বিলের তারিখ এসে গেছে সেগুলো AddLiability-তে তৈরি করার ফাংশন
const generateDueRecurringLiabilitiesForCurrentMonth = async () => {
  const now = new Date();
  const currentMonth = getCurrentYearMonth(now);
  const currentDay = now.getDate();

  const templates = await RecurringLiability.find({
    isActive: true,
    billingDayOfMonth: { $lte: currentDay },
    lastGeneratedMonth: { $ne: currentMonth },
  });

  const generatedDocs: any[] = [];

  for (const tpl of templates) {
    // ডাবল এন্ট্রি ঠেকাতে চেক করা হচ্ছে এই মাসে ইতিমধ্যে তৈরি হয়েছে কি না
    const alreadyExists = await AddLiability.exists({
      recurringTemplateId: tpl._id,
      billingMonth: currentMonth,
    });

    if (!alreadyExists) {
      const voucherNo = await generateLiabilityVoucherNo();
      const amount = round2(Number(tpl.defaultAmount || 0));
      const billDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        tpl.billingDayOfMonth
      );

      const created = await AddLiability.create({
        voucherNo,
        date: billDate,
        liabilityGroup: tpl.liabilityGroup,
        liabilitySubgroup: tpl.liabilitySubgroup,
        liabilityType: "payable",
        liabilitySource: tpl.liabilitySource,
        sourceDetails: `${tpl.title} - ${tpl.sourceDetails} (${currentMonth})`,
        user: tpl.user,
        bankAccount: null,
        expenseGroup: tpl.expenseGroup || null,
        expenseType: tpl.expenseType || null,
        recurringTemplateId: tpl._id,
        billingMonth: currentMonth,
        principalAmount: amount,
        interestMode: "none",
        interestValue: 0,
        interestAmount: 0,
        totalPayable: amount,
        paidPrincipal: 0,
        paidInterest: 0,
        paidAmount: 0,
        dueAmount: amount,
        status: "due",
        note: tpl.note || `Auto-generated monthly bill for ${currentMonth}`,
        interestLogs: [],
        payments: [],
        createdBy: tpl.createdBy || tpl.user,
      });

      generatedDocs.push(created);
    }

    tpl.lastGeneratedMonth = currentMonth;
    await tpl.save();
  }

  return {
    month: currentMonth,
    generatedCount: generatedDocs.length,
    generatedDocs,
  };
};

const createRecurringLiabilityIntoDB = async (
  payload: Record<string, any>,
  requester?: IJwtPayload
) => {
  const sourceDoc = await LiabilitySource.findById(payload.liabilitySource);
  if (!sourceDoc) {
    throw new Error("Referenced Liability Source does not exist");
  }

  const created = await RecurringLiability.create({
    title: payload.title.trim(),
    liabilityGroup: payload.liabilityGroup,
    liabilitySubgroup: payload.liabilitySubgroup,
    liabilitySource: sourceDoc._id,
    sourceDetails: payload.sourceDetails.trim(),
    user: payload.user,
    expenseGroup: payload.expenseGroup || null,
    expenseType: payload.expenseType || null,
    defaultAmount: round2(Number(payload.defaultAmount || 0)),
    billingDayOfMonth: Number(payload.billingDayOfMonth || 1),
    isActive: payload.isActive !== undefined ? payload.isActive : true,
    note: payload.note?.trim() || "",
    createdBy: requester?.userId
      ? new mongoose.Types.ObjectId(requester.userId)
      : payload.user,
  });

  // তৈরি করার সাথে সাথেই যদি চলমান মাসের তারিখ পার হয়ে থাকে তবে এই মাসের বিলটিও জেনারেট করে দেবে
  await generateDueRecurringLiabilitiesForCurrentMonth();

  return await populateRecurringQuery(
    RecurringLiability.findById(created._id)
  );
};

const getAllRecurringLiabilitiesFromDB = async (
  query: Record<string, any> = {}
) => {
  // লিস্ট লোড করার সময় অটোমেটিক চেক করে চলমান মাসের প্রাপ্য বিল জেনারেট করে নেবে
  await generateDueRecurringLiabilitiesForCurrentMonth();

  const filter: Record<string, any> = {};
  if (query.user && mongoose.isValidObjectId(String(query.user))) {
    filter.user = query.user;
  }
  if (
    query.liabilitySource &&
    mongoose.isValidObjectId(String(query.liabilitySource))
  ) {
    filter.liabilitySource = query.liabilitySource;
  }
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === "true" || query.isActive === true;
  }

  return await populateRecurringQuery(
    RecurringLiability.find(filter).sort({ billingDayOfMonth: 1, createdAt: -1 })
  );
};

const getSingleRecurringLiabilityFromDB = async (id: string) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return await populateRecurringQuery(RecurringLiability.findById(id));
};

const updateRecurringLiabilityIntoDB = async (
  id: string,
  payload: Record<string, any>
) => {
  const updateDoc: Record<string, any> = { ...payload };
  if (payload.liabilitySource) {
    const sourceDoc = await LiabilitySource.findById(payload.liabilitySource);
    if (!sourceDoc) {
      throw new Error("Referenced Liability Source does not exist");
    }
    updateDoc.liabilitySource = sourceDoc._id;
  }
  if (payload.defaultAmount !== undefined) {
    updateDoc.defaultAmount = round2(Number(payload.defaultAmount));
  }

  return await populateRecurringQuery(
    RecurringLiability.findByIdAndUpdate(id, updateDoc, {
      new: true,
      runValidators: true,
    })
  );
};

const deleteRecurringLiabilityFromDB = async (id: string) => {
  return await RecurringLiability.findByIdAndDelete(id);
};

export const RecurringLiabilityService = {
  generateDueRecurringLiabilitiesForCurrentMonth,
  createRecurringLiabilityIntoDB,
  getAllRecurringLiabilitiesFromDB,
  getSingleRecurringLiabilityFromDB,
  updateRecurringLiabilityIntoDB,
  deleteRecurringLiabilityFromDB,
};