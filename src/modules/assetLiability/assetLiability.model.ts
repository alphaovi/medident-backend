import { Schema, model } from "mongoose";
import { IAssetLiabilityDocument, TAssetLiabilityPayment } from "./assetLiability.interface.js";

const assetLiabilityPaymentSchema = new Schema<TAssetLiabilityPayment>(
  {
    paymentVoucherNo: { type: String, required: true },
    date: { type: Date, required: true, default: Date.now },
    paidByUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
    bankAccount: { type: Schema.Types.ObjectId, ref: "BanksDetail", required: true },
    paidAmount: { type: Number, required: true, min: 0.0001 },
    note: { type: String, trim: true, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const assetLiabilitySchema = new Schema<IAssetLiabilityDocument>(
  {
    voucherNo: { type: String, required: true, unique: true, trim: true },
    date: { type: Date, required: true, default: Date.now },
    assetRecordId: { type: Schema.Types.ObjectId, ref: "Assets", required: true },
    assetsGroup: { type: Schema.Types.ObjectId, ref: "AssetsGroup", required: true },
    assetsSubGroup: { type: Schema.Types.ObjectId, ref: "AssetsSubGroup", required: true },
    supplierName: { type: String, trim: true, default: "" },
    assetSummary: { type: String, required: false, trim: true, default: "" },
    totalAssetCost: { type: Number, required: true, min: 0 },
    downPayment: { type: Number, default: 0, min: 0 },
    payableAmount: { type: Number, required: true, min: 0.01 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["due", "partial", "paid"], default: "due", index: true },
    notes: { type: String, trim: true, default: "" },
    payments: { type: [assetLiabilityPaymentSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, versionKey: false }
);

export const AssetLiability = model<IAssetLiabilityDocument>("AssetLiability", assetLiabilitySchema);