import mongoose, { Types } from "mongoose";
import { BanksDetailModel } from "./banksDetail.model.js";
import { UserModel } from "../user/user.model.js";
import { IJwtPayload } from "../user/user.interface.js";

const round2 = (num: number): number => Number(Number(num).toFixed(2));

const isAdminUser = (requester: IJwtPayload) => {
  const role = requester.role?.toLowerCase();
  return role === "admin" || role === "superadmin" || role === "super_admin";
};

const createBankDetailIntoDB = async (
  payload: Record<string, any>,
  requester: IJwtPayload
) => {
  const targetUserId =
    isAdminUser(requester) && payload.user ? payload.user : requester.userId;

  const userDoc = await UserModel.findById(targetUserId).select("_id");
  if (!userDoc) {
    throw new Error("Target user not found");
  }

  const openingBalance = round2(
    Number(payload.openingBalance ?? payload.currentBalance ?? 0)
  );

  const initialTransactions: any[] = [];
  const createdId = new mongoose.Types.ObjectId();

  if (openingBalance > 0) {
    initialTransactions.push({
      bankAccount: createdId,
      type: "deposit",
      direction: "in",
      amount: openingBalance,
      date: new Date(),
      note: "Opening Balance",
    });
  }

  const created = await BanksDetailModel.create({
    _id: createdId,
    user: userDoc._id,
    bankName: payload.bankName.trim(),
    accountNo: payload.accountNo?.trim() || "",
    accountName: payload.accountName.trim(),
    branch: payload.branch?.trim() || "",
    details: payload.details?.trim() || "",
    isActive: payload.isActive !== undefined ? payload.isActive : true,
    currentBalance: openingBalance,
    transactions: initialTransactions,
  });

  return await BanksDetailModel.findById(created._id).populate(
    "user",
    "name email role"
  );
};

const getAllBankDetailsFromDB = async (
  requester: IJwtPayload,
  query: Record<string, any> = {}
) => {
  const admin = isAdminUser(requester);
  const filter: Record<string, any> = {};

  if (!admin) {
    filter.user = requester.userId;
  } else if (query.user && mongoose.isValidObjectId(String(query.user))) {
    filter.user = query.user;
  }

  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === "true" || query.isActive === true;
  }

  return await BanksDetailModel.find(filter)
    .populate("user", "name email role phone")
    .sort({ createdAt: -1 });
};

const getSingleBankDetailFromDB = async (id: string) => {
  return await BanksDetailModel.findById(id).populate(
    "user",
    "name email role phone"
  );
};

const updateBankDetailIntoDB = async (
  id: string,
  payload: Record<string, any>
) => {
  const updateData: Record<string, any> = { ...payload };
  delete updateData.currentBalance;
  delete updateData.transactions;

  return await BanksDetailModel.findByIdAndUpdate(id, updateData, {
    new: true,
    runValidators: true,
  }).populate("user", "name email role");
};

const deleteBankDetailFromDB = async (id: string) => {
  return await BanksDetailModel.findByIdAndDelete(id);
};

const depositIntoBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) throw new Error("Bank account not found");

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) throw new Error("Deposit amount must be greater than 0");

  bank.currentBalance = round2(Number(bank.currentBalance || 0) + amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "deposit",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    note: params.note || "Deposit",
  } as any);

  await bank.save();
  return bank;
};

const recordSalesDepositIntoBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) throw new Error("Selected bank/cash account not found");

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  bank.currentBalance = round2(Number(bank.currentBalance || 0) + amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "deposit",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Sales order payment deposit",
  } as any);

  await bank.save();
  return bank;
};

const transferBetweenBanks = async (params: {
  fromBankId: Types.ObjectId | string;
  toBankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  note?: string;
}) => {
  if (String(params.fromBankId) === String(params.toBankId)) {
    throw new Error("Source and destination accounts cannot be the same");
  }

  const fromBank = await BanksDetailModel.findById(params.fromBankId);
  const toBank = await BanksDetailModel.findById(params.toBankId);
  if (!fromBank || !toBank) {
    throw new Error("One or both bank accounts not found");
  }

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) throw new Error("Transfer amount must be greater than 0");

  if (Number(fromBank.currentBalance || 0) < amount) {
    throw new Error(
      `Insufficient balance in ${fromBank.bankName} (${fromBank.accountName})`
    );
  }

  const txDate = params.date ? new Date(params.date) : new Date();

  fromBank.currentBalance = round2(Number(fromBank.currentBalance || 0) - amount);
  fromBank.transactions.push({
    bankAccount: fromBank._id,
    type: "transfer_out",
    direction: "out",
    amount,
    date: txDate,
    fromAccount: fromBank._id,
    toAccount: toBank._id,
    note: params.note || `Transfer to ${toBank.bankName} (${toBank.accountName})`,
  } as any);

  toBank.currentBalance = round2(Number(toBank.currentBalance || 0) + amount);
  toBank.transactions.push({
    bankAccount: toBank._id,
    type: "transfer_in",
    direction: "in",
    amount,
    date: txDate,
    fromAccount: fromBank._id,
    toAccount: toBank._id,
    note:
      params.note ||
      `Transfer from ${fromBank.bankName} (${fromBank.accountName})`,
  } as any);

  await fromBank.save();
  await toBank.save();

  return { fromBank, toBank };
};

const recordExpenseOutFromBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) throw new Error("Selected bank/cash account not found");

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  const currentBalance = round2(Number(bank.currentBalance || 0));
  if (currentBalance < amount) {
    throw new Error(
      `Insufficient balance in ${bank.bankName} (${bank.accountName}). Available: ৳${currentBalance}, Required: ৳${amount}`
    );
  }

  bank.currentBalance = round2(currentBalance - amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "expense",
    direction: "out",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Expense Payment",
  } as any);

  await bank.save();
  return bank;
};

const refundExpenseIntoBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) throw new Error("Selected bank/cash account not found");

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  bank.currentBalance = round2(Number(bank.currentBalance || 0) + amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "expense_refund",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Expense Refund",
  } as any);

  await bank.save();
  return bank;
};

const recordAssetPurchaseOutFromBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) throw new Error("Selected bank/cash account not found");

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  const currentBalance = round2(Number(bank.currentBalance || 0));
  if (currentBalance < amount) {
    throw new Error(
      `Insufficient balance in ${bank.bankName} (${bank.accountName}). Available: ৳${currentBalance}, Required: ৳${amount}`
    );
  }

  bank.currentBalance = round2(currentBalance - amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "asset_purchase",
    direction: "out",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Asset Purchase",
  } as any);

  await bank.save();
  return bank;
};

const recordAssetSellDepositIntoBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) throw new Error("Selected bank/cash account not found");

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  bank.currentBalance = round2(Number(bank.currentBalance || 0) + amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "asset_sell",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Asset Sell",
  } as any);

  await bank.save();
  return bank;
};

const recordAssetLiabilityPaymentOutFromBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) throw new Error("Selected bank/cash account not found");

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  const currentBalance = round2(Number(bank.currentBalance || 0));
  if (currentBalance < amount) {
    throw new Error(
      `Insufficient balance in ${bank.bankName} (${bank.accountName}). Available: ৳${currentBalance}, Required: ৳${amount}`
    );
  }

  bank.currentBalance = round2(currentBalance - amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "asset_liability_paid",
    direction: "out",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Asset Liability Installment Payment",
  } as any);

  await bank.save();
  return bank;
};

const recordAssetLiabilityRefundIntoBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) throw new Error("Selected bank/cash account not found");

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  bank.currentBalance = round2(Number(bank.currentBalance || 0) + amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "asset_liability_refund",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Reversed Asset Liability Payment",
  } as any);

  await bank.save();
  return bank;
};

const recordLiabilityDepositIntoBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) {
    throw new Error("Selected bank/cash account not found");
  }

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  const currentBalance = round2(Number(bank.currentBalance || 0));
  bank.currentBalance = round2(currentBalance + amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "liability_in",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Liability / Loan Received",
  } as any);

  await bank.save();
  return bank;
};

const recordLiabilityPaymentOutFromBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) {
    throw new Error("Selected bank/cash account not found");
  }

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  const currentBalance = round2(Number(bank.currentBalance || 0));
  if (currentBalance < amount) {
    throw new Error(
      `Insufficient balance in ${bank.bankName} (${bank.accountName}). Available: ৳${currentBalance}, Required: ৳${amount}`
    );
  }

  bank.currentBalance = round2(currentBalance - amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "liability_paid",
    direction: "out",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Liability Payment",
  } as any);

  await bank.save();
  return bank;
};

const recordEquityDepositIntoBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) throw new Error("Selected bank/cash account not found");

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  bank.currentBalance = round2(Number(bank.currentBalance || 0) + amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "equity_in",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Owner Equity Capital Deposit",
  } as any);

  await bank.save();
  return bank;
};

const recordEquityOutFromBank = async (params: {
  bankId: Types.ObjectId | string;
  amount: number;
  date?: Date | string;
  referenceId?: Types.ObjectId | string | null;
  note?: string;
}) => {
  const bank = await BanksDetailModel.findById(params.bankId);
  if (!bank) throw new Error("Selected bank/cash account not found");

  const amount = round2(Number(params.amount || 0));
  if (amount <= 0) return bank;

  const currentBalance = round2(Number(bank.currentBalance || 0));
  if (currentBalance < amount) {
    throw new Error(
      `Insufficient balance in ${bank.bankName} (${bank.accountName}). Available: ৳${currentBalance}, Required: ৳${amount}`
    );
  }

  bank.currentBalance = round2(currentBalance - amount);
  bank.transactions.push({
    bankAccount: bank._id,
    type: "equity_out",
    direction: "out",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Shareholder Equity Refund",
  } as any);

  await bank.save();
  return bank;
};

export const BanksDetailServices = {
  createBankDetailIntoDB,
  getAllBankDetailsFromDB,
  getSingleBankDetailFromDB,
  updateBankDetailIntoDB,
  deleteBankDetailFromDB,
  depositIntoBank,
  recordSalesDepositIntoBank,
  transferBetweenBanks,
  recordExpenseOutFromBank,
  refundExpenseIntoBank,
  recordAssetPurchaseOutFromBank,
  recordAssetSellDepositIntoBank,
  recordAssetLiabilityPaymentOutFromBank,
  recordAssetLiabilityRefundIntoBank,
  recordLiabilityDepositIntoBank,
  recordLiabilityPaymentOutFromBank,
  recordEquityDepositIntoBank,
  recordEquityOutFromBank,
};