import mongoose, { Types } from "mongoose";
import { ShareholderEquity, ShareTransfer } from "./equity.model.js";
import { BanksDetailModel } from "../banksDetail/banksDetail.model.js";
import { BanksDetailServices } from "../banksDetail/banksDetail.service.js";
import { IJwtPayload } from "../user/user.interface.js";

const round4 = (num: number): number => Number(Number(num).toFixed(4));
const round2 = (num: number): number => Number(Number(num).toFixed(2));

const isAdminUser = (requester?: IJwtPayload) => {
  const role = requester?.role?.toLowerCase();
  return role === "admin" || role === "superadmin" || role === "super_admin";
};

const generateTransferVoucherNo = async (): Promise<string> => {
  const year = new Date().getFullYear();
  const count = await ShareTransfer.countDocuments();
  return `SH-TR-${year}-${String(count + 1).padStart(4, "0")}-${Date.now()
    .toString()
    .slice(-3)}`;
};

/**
 * সকল শেয়ারহোল্ডারের মোট ইক্যুইটি অনুযায়ী ১০০% এর মধ্যে প্রত্যেকের শেয়ার % রিক্যালকুলেট করে সেভ করে
 */
const recalculateAllSharePercentages = async () => {
  const allShareholders = await ShareholderEquity.find({}).sort({
    createdAt: 1,
  });

  const totalEquity = round4(
    allShareholders.reduce((sum, s) => sum + Number(s.equityAmount || 0), 0)
  );

  if (totalEquity <= 0) {
    for (const s of allShareholders) {
      s.sharePercentage = 0;
      await s.save();
    }
    return { totalEquity: 0, shareholders: allShareholders };
  }

  let accumulatedPct = 0;
  for (let i = 0; i < allShareholders.length; i++) {
    const s = allShareholders[i];
    if (i === allShareholders.length - 1 && Number(s.equityAmount || 0) > 0) {
      s.sharePercentage = round4(Math.max(0, 100 - accumulatedPct));
    } else {
      const pct = round4((Number(s.equityAmount || 0) / totalEquity) * 100);
      s.sharePercentage = pct;
      accumulatedPct = round4(accumulatedPct + pct);
    }
    await s.save();
  }

  const updated = await ShareholderEquity.find({}).sort({
    sharePercentage: -1,
    createdAt: 1,
  });

  return { totalEquity, shareholders: updated };
};

/**
 * ১. নতুন ইক্যুইটি যোগ করা (User & Role-based Bank Deposit Validation সহ)
 */
const addShareholderEquityIntoDB = async (
  payload: {
    shareholderId?: string | null;
    shareholderName: string;
    phone: string;
    email?: string;
    address?: string;
    nidOrRegNo?: string;
    equityAmount: number;
    depositToUser?: string | null;
    depositToBank?: string | null;
    joinDate?: string;
    notes?: string;
  },
  requester?: IJwtPayload
) => {
  const amount = round2(Number(payload.equityAmount || 0));
  if (amount <= 0) {
    throw new Error("Equity amount must be greater than 0");
  }

  const entryDate = payload.joinDate ? new Date(payload.joinDate) : new Date();
  let bankId: Types.ObjectId | null = null;

  if (payload.depositToBank && mongoose.isValidObjectId(payload.depositToBank)) {
    const bankDoc = await BanksDetailModel.findById(payload.depositToBank);
    if (!bankDoc) {
      throw new Error("Selected bank account does not exist");
    }

    const bankOwnerId =
      typeof bankDoc.user === "object" &&
      bankDoc.user !== null &&
      "_id" in bankDoc.user
        ? String((bankDoc.user as any)._id)
        : String(bankDoc.user);

    const admin = isAdminUser(requester);

    // Admin না হলে শুধুমাত্র লগইন ইউজারের নিজের ব্যাংক অ্যাকাউন্টেই ডিপোজিট করতে পারবেন
    if (requester && !admin && bankOwnerId !== String(requester.userId)) {
      throw new Error(
        "Forbidden: You can only deposit equity into your own bank account"
      );
    }

    // Admin যদি নির্দিষ্ট কোনো User সিলেক্ট করে থাকেন, তবে ব্যাংকটি ওই ইউজারের কি না চেক করা
    if (
      admin &&
      payload.depositToUser &&
      bankOwnerId !== String(payload.depositToUser)
    ) {
      throw new Error(
        "Selected bank account does not belong to the selected user"
      );
    }

    bankId = bankDoc._id;

    // সিলেক্ট করা ব্যাংক অ্যাকাউন্টে ইক্যুইটি ক্যাপিটাল জমা (+) করা
    if (
      typeof (BanksDetailServices as any).recordAssetSellDepositIntoBank ===
      "function"
    ) {
      await BanksDetailServices.recordAssetSellDepositIntoBank({
        bankId: bankDoc._id,
        amount,
        date: entryDate,
        note: `Owner Equity Capital Deposit: ${payload.shareholderName.trim()}`,
      });
    }
  }

  let shareholderDoc = null;

  if (payload.shareholderId && mongoose.isValidObjectId(payload.shareholderId)) {
    shareholderDoc = await ShareholderEquity.findById(payload.shareholderId);
  } else {
    shareholderDoc = await ShareholderEquity.findOne({
      shareholderName: {
        $regex: `^${payload.shareholderName.trim()}$`,
        $options: "i",
      },
      phone: payload.phone.trim(),
    });
  }

  if (shareholderDoc) {
    shareholderDoc.equityAmount = round2(
      Number(shareholderDoc.equityAmount || 0) + amount
    );
    if (payload.email) shareholderDoc.email = payload.email.trim();
    if (payload.address) shareholderDoc.address = payload.address.trim();
    if (payload.nidOrRegNo) shareholderDoc.nidOrRegNo = payload.nidOrRegNo.trim();
    if (payload.notes) shareholderDoc.notes = payload.notes.trim();
    shareholderDoc.isActive = true;
    shareholderDoc.investments.push({
      date: entryDate,
      amount,
      depositToBank: bankId,
      note: payload.notes?.trim() || "Additional Equity Investment",
    });
    await shareholderDoc.save();
  } else {
    shareholderDoc = await ShareholderEquity.create({
      shareholderName: payload.shareholderName.trim(),
      phone: payload.phone.trim(),
      email: payload.email?.trim() || "",
      address: payload.address?.trim() || "",
      nidOrRegNo: payload.nidOrRegNo?.trim() || "",
      equityAmount: amount,
      sharePercentage: 0,
      joinDate: entryDate,
      isActive: true,
      notes: payload.notes?.trim() || "",
      investments: [
        {
          date: entryDate,
          amount,
          depositToBank: bankId,
          note: payload.notes?.trim() || "Initial Equity Capital",
        },
      ],
      createdBy: requester?.userId
        ? new Types.ObjectId(requester.userId)
        : null,
    });
  }

  const recalculated = await recalculateAllSharePercentages();
  const latestDoc = await ShareholderEquity.findById(shareholderDoc._id);

  return {
    shareholder: latestDoc,
    totalCompanyEquity: recalculated.totalEquity,
    allShareholders: recalculated.shareholders,
  };
};

/**
 * ২. সকল শেয়ারহোল্ডার ও ১০০% মালিকানা সামারি দেখা
 */
const getAllShareholdersFromDB = async () => {
  const { totalEquity, shareholders } = await recalculateAllSharePercentages();

  const totalAllocatedPercentage = round4(
    shareholders.reduce((sum, s) => sum + Number(s.sharePercentage || 0), 0)
  );

  return {
    summary: {
      totalShareholders: shareholders.length,
      activeShareholders: shareholders.filter((s) => Number(s.equityAmount) > 0)
        .length,
      totalCompanyEquity: totalEquity,
      totalAllocatedPercentage,
    },
    shareholders,
  };
};

/**
 * ৩. শেয়ারহোল্ডারের সাধারণ তথ্য আপডেট করা
 */
const updateShareholderInfoIntoDB = async (
  id: string,
  payload: Record<string, any>
) => {
  const doc = await ShareholderEquity.findById(id);
  if (!doc) return null;

  if (payload.shareholderName !== undefined)
    doc.shareholderName = payload.shareholderName.trim();
  if (payload.phone !== undefined) doc.phone = payload.phone.trim();
  if (payload.email !== undefined) doc.email = payload.email.trim();
  if (payload.address !== undefined) doc.address = payload.address.trim();
  if (payload.nidOrRegNo !== undefined)
    doc.nidOrRegNo = payload.nidOrRegNo.trim();
  if (payload.notes !== undefined) doc.notes = payload.notes.trim();
  if (payload.isActive !== undefined) doc.isActive = Boolean(payload.isActive);

  await doc.save();
  return doc;
};

/**
 * ৪. শেয়ার বিক্রি / হস্তান্তর (Seller থেকে % মাইনাস এবং Buyer-এ % প্লাস)
 */
const sellShareBetweenShareholdersIntoDB = async (
  payload: {
    date?: string;
    sellerId: string;
    buyerType: "existing" | "new";
    buyerId?: string | null;
    buyerName?: string;
    buyerPhone?: string;
    buyerEmail?: string;
    buyerAddress?: string;
    buyerNidOrRegNo?: string;
    sellPercentage: number;
    salePrice?: number;
    notes?: string;
  },
  requester?: IJwtPayload
) => {
  const { totalEquity } = await recalculateAllSharePercentages();
  if (totalEquity <= 0) {
    throw new Error("Total company equity is 0. Cannot sell shares.");
  }

  const seller = await ShareholderEquity.findById(payload.sellerId);
  if (!seller) {
    throw new Error("Seller shareholder not found");
  }

  const sellPct = round4(Number(payload.sellPercentage || 0));
  if (sellPct <= 0) {
    throw new Error("Sell share percentage must be greater than 0");
  }

  const sellerCurrentPct = round4(Number(seller.sharePercentage || 0));
  if (sellPct > round4(sellerCurrentPct + 0.0001)) {
    throw new Error(
      `Insufficient share! ${seller.shareholderName} owns ${sellerCurrentPct}%, cannot sell ${sellPct}%.`
    );
  }

  let buyer = null;
  if (payload.buyerType === "existing") {
    if (!payload.buyerId || !mongoose.isValidObjectId(payload.buyerId)) {
      throw new Error("Please select an existing buyer shareholder");
    }
    if (String(payload.buyerId) === String(seller._id)) {
      throw new Error("Seller and Buyer cannot be the same shareholder");
    }
    buyer = await ShareholderEquity.findById(payload.buyerId);
    if (!buyer) {
      throw new Error("Selected buyer shareholder not found");
    }
  } else {
    if (!payload.buyerName?.trim() || !payload.buyerPhone?.trim()) {
      throw new Error("New buyer's name and phone number are required");
    }

    buyer = await ShareholderEquity.findOne({
      shareholderName: {
        $regex: `^${payload.buyerName.trim()}$`,
        $options: "i",
      },
      phone: payload.buyerPhone.trim(),
    });

    if (buyer && String(buyer._id) === String(seller._id)) {
      throw new Error("Seller and Buyer cannot be the same shareholder");
    }

    if (!buyer) {
      buyer = await ShareholderEquity.create({
        shareholderName: payload.buyerName.trim(),
        phone: payload.buyerPhone.trim(),
        email: payload.buyerEmail?.trim() || "",
        address: payload.buyerAddress?.trim() || "",
        nidOrRegNo: payload.buyerNidOrRegNo?.trim() || "",
        equityAmount: 0,
        sharePercentage: 0,
        joinDate: payload.date ? new Date(payload.date) : new Date(),
        isActive: true,
        notes: `Joined by purchasing ${sellPct}% share from ${seller.shareholderName}`,
        investments: [],
        createdBy: requester?.userId
          ? new Types.ObjectId(requester.userId)
          : null,
      });
    }
  }

  const transferDate = payload.date ? new Date(payload.date) : new Date();
  const buyerPrevPct = round4(Number(buyer.sharePercentage || 0));

  const transferredEquityValue =
    sellPct >= sellerCurrentPct
      ? round4(Number(seller.equityAmount))
      : round4((totalEquity * sellPct) / 100);

  seller.equityAmount = round4(
    Math.max(0, Number(seller.equityAmount) - transferredEquityValue)
  );
  buyer.equityAmount = round4(
    Number(buyer.equityAmount) + transferredEquityValue
  );
  buyer.isActive = true;

  await seller.save();
  await buyer.save();

  await recalculateAllSharePercentages();

  const updatedSeller = await ShareholderEquity.findById(seller._id);
  const updatedBuyer = await ShareholderEquity.findById(buyer._id);

  const voucherNo = await generateTransferVoucherNo();

  const transferRecord = await ShareTransfer.create({
    transferVoucherNo: voucherNo,
    date: transferDate,
    sellerId: seller._id,
    sellerName: seller.shareholderName,
    buyerId: buyer._id,
    buyerName: buyer.shareholderName,
    transferredPercentage: sellPct,
    transferredEquityValue,
    salePrice: round2(Number(payload.salePrice || transferredEquityValue)),
    sellerPrevPercentage: sellerCurrentPct,
    sellerNewPercentage: updatedSeller?.sharePercentage ?? 0,
    buyerPrevPercentage: buyerPrevPct,
    buyerNewPercentage: updatedBuyer?.sharePercentage ?? 0,
    notes: payload.notes?.trim() || "",
    createdBy: requester?.userId
      ? new Types.ObjectId(requester.userId)
      : null,
  });

  return {
    transfer: transferRecord,
    seller: updatedSeller,
    buyer: updatedBuyer,
  };
};

/**
 * ৫. সকল শেয়ার বিক্রি / ট্রান্সফার হিস্ট্রি দেখা
 */
const getAllShareTransfersFromDB = async () => {
  return await ShareTransfer.find({})
    .populate("sellerId", "shareholderName phone sharePercentage equityAmount")
    .populate("buyerId", "shareholderName phone sharePercentage equityAmount")
    .sort({ date: -1, createdAt: -1 });
};

/**
 * ৬. শেয়ারহোল্ডার ডিলিট করা
 */
const deleteShareholderEquityFromDB = async (id: string) => {
  const doc = await ShareholderEquity.findById(id);
  if (!doc) return null;

  const hasTransfers = await ShareTransfer.exists({
    $or: [{ sellerId: doc._id }, { buyerId: doc._id }],
  });

  if (hasTransfers) {
    throw new Error(
      "Cannot delete a shareholder involved in share transfer records."
    );
  }

  for (const inv of doc.investments || []) {
    if (inv.depositToBank && Number(inv.amount) > 0) {
      await BanksDetailServices.recordAssetPurchaseOutFromBank({
        bankId: inv.depositToBank,
        amount: inv.amount,
        date: new Date(),
        note: `Deleted Shareholder Equity Refund: ${doc.shareholderName}`,
      });
    }
  }

  await ShareholderEquity.findByIdAndDelete(id);
  await recalculateAllSharePercentages();

  return doc;
};

export const EquityService = {
  addShareholderEquityIntoDB,
  getAllShareholdersFromDB,
  updateShareholderInfoIntoDB,
  sellShareBetweenShareholdersIntoDB,
  getAllShareTransfersFromDB,
  deleteShareholderEquityFromDB,
};