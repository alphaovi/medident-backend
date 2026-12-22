import mongoose, { Types } from "mongoose";
import { BanksDetailModel, BankTransactionModel } from "./banksDetail.model.js";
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

  const createdId = new mongoose.Types.ObjectId();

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
  });

  if (openingBalance > 0) {
    await BankTransactionModel.create({
      bankAccount: createdId,
      type: "deposit",
      direction: "in",
      amount: openingBalance,
      date: new Date(),
      note: "Opening Balance",
    });
  }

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

// 🟢 নির্দিষ্ট একটি ব্যাংকের ট্রানজেকশন (পেজিনেশন ও ফিল্টার সহ)
const getBankTransactionsFromDB = async (
  bankId: string,
  query: Record<string, any> = {}
) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.max(1, Number(query.limit) || 20);
  const skip = (page - 1) * limit;

  const filter: Record<string, any> = { bankAccount: bankId };

  if (query.type) {
    filter.type = query.type;
  }
  if (query.direction && ["in", "out"].includes(String(query.direction))) {
    filter.direction = query.direction;
  }
  if (query.startDate || query.endDate) {
    filter.date = {};
    if (query.startDate) filter.date.$gte = new Date(String(query.startDate));
    if (query.endDate) {
      const end = new Date(String(query.endDate));
      end.setHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }

  const [data, total] = await Promise.all([
    BankTransactionModel.find(filter)
      .populate("fromAccount", "bankName accountNo accountName")
      .populate("toAccount", "bankName accountNo accountName")
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    BankTransactionModel.countDocuments(filter),
  ]);

  return {
    meta: { page, limit, total, totalPage: Math.ceil(total / limit) },
    data,
  };
};

// 🟢 সব ব্যাংক ও ক্যাশ অ্যাকাউন্টের সব ট্রানজেকশন একসাথে (Global Transaction History)
const getAllBankTransactionsFromDB = async (
  requester: IJwtPayload,
  query: Record<string, any> = {}
) => {
  const admin = isAdminUser(requester);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.max(1, Number(query.limit) || 20);
  const skip = (page - 1) * limit;

  const filter: Record<string, any> = {};

  if (!admin) {
    const userBanks = await BanksDetailModel.find({
      user: requester.userId,
    }).select("_id");
    const bankIds = userBanks.map((b) => b._id);
    filter.bankAccount = { $in: bankIds };
  } else if (
    query.bankAccount &&
    mongoose.isValidObjectId(String(query.bankAccount))
  ) {
    filter.bankAccount = query.bankAccount;
  }

  if (query.type) {
    filter.type = query.type;
  }
  if (query.direction && ["in", "out"].includes(String(query.direction))) {
    filter.direction = query.direction;
  }
  if (query.startDate || query.endDate) {
    filter.date = {};
    if (query.startDate) filter.date.$gte = new Date(String(query.startDate));
    if (query.endDate) {
      const end = new Date(String(query.endDate));
      end.setHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }

  const [data, total] = await Promise.all([
    BankTransactionModel.find(filter)
      .populate({
        path: "bankAccount",
        select: "bankName accountNo accountName user",
        populate: { path: "user", select: "name email" },
      })
      .populate("fromAccount", "bankName accountNo accountName")
      .populate("toAccount", "bankName accountNo accountName")
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    BankTransactionModel.countDocuments(filter),
  ]);

  return {
    meta: { page, limit, total, totalPage: Math.ceil(total / limit) },
    data,
  };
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
  await BankTransactionModel.deleteMany({ bankAccount: id });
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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "deposit",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    note: params.note || "Deposit",
  });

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "deposit",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    toAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Sales order payment deposit",
  });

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
  toBank.currentBalance = round2(Number(toBank.currentBalance || 0) + amount);

  await fromBank.save();
  await toBank.save();

  await BankTransactionModel.insertMany([
    {
      bankAccount: fromBank._id,
      type: "transfer_out",
      direction: "out",
      amount,
      date: txDate,
      fromAccount: fromBank._id,
      toAccount: toBank._id,
      note:
        params.note || `Transfer to ${toBank.bankName} (${toBank.accountName})`,
    },
    {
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
    },
  ]);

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "expense",
    direction: "out",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    fromAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Expense Payment",
  });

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "expense_refund",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    toAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Expense Refund",
  });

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "asset_purchase",
    direction: "out",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    fromAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Asset Purchase",
  });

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "asset_sell",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    toAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Asset Sell",
  });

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "asset_liability_paid",
    direction: "out",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    fromAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Asset Liability Installment Payment",
  });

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "asset_liability_refund",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    toAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Reversed Asset Liability Payment",
  });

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "liability_in",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    toAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Liability / Loan Received",
  });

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "liability_paid",
    direction: "out",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    fromAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Liability Payment",
  });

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "equity_in",
    direction: "in",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    toAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Owner Equity Capital Deposit",
  });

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
  await bank.save();

  await BankTransactionModel.create({
    bankAccount: bank._id,
    type: "equity_out",
    direction: "out",
    amount,
    date: params.date ? new Date(params.date) : new Date(),
    fromAccount: bank._id,
    referenceId: params.referenceId
      ? new mongoose.Types.ObjectId(String(params.referenceId))
      : null,
    note: params.note || "Shareholder Equity Refund",
  });

  return bank;
};

export const BanksDetailServices = {
  createBankDetailIntoDB,
  getAllBankDetailsFromDB,
  getSingleBankDetailFromDB,
  getBankTransactionsFromDB,
  getAllBankTransactionsFromDB,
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