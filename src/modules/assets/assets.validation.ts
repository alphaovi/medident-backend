import { z } from "zod";

const assetItemSchema = z.object({
  purchaseDate: z.string().optional(),
  assetName: z.string().trim().optional().default(""),
  assetCode: z.string().trim().optional().default(""),
  quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
  unitPrice: z.coerce.number().min(0, "Unit price cannot be negative"),
  depreciationPeriod: z.enum(["monthly", "yearly"]).optional().default("yearly"),
  depreciationMode: z.enum(["percentage", "amount"]).optional().default("percentage"),
  depreciationValue: z.coerce.number().min(0).optional().default(0),
  notes: z.string().trim().optional().default(""),
});

const createAssetsValidationSchema = z.object({
  body: z.object({
    assetsGroup: z.string().min(1, "Asset Group is required"),
    assetsSubGroup: z.string().min(1, "Asset Sub-Group is required"),
    paidBy: z.string().optional().nullable(),
    paidFrom: z.string().optional().nullable(),
    supplierName: z.string().trim().optional().default(""),
    paidAmount: z.coerce.number().min(0).optional(),
    assets: z.array(assetItemSchema).min(1, "At least one asset item is required"),
  }),
});

const updateAssetsValidationSchema = z.object({
  body: z.object({
    assetsGroup: z.string().optional(),
    assetsSubGroup: z.string().optional(),
    paidBy: z.string().optional().nullable(),
    paidFrom: z.string().optional().nullable(),
    supplierName: z.string().trim().optional(),
    paidAmount: z.coerce.number().min(0).optional(),
    assets: z.array(assetItemSchema).optional(),
  }),
});

export const AssetsValidation = {
  createAssetsValidationSchema,
  updateAssetsValidationSchema,
};