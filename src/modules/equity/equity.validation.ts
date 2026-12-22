import { z } from "zod";

const addShareholderEquityValidationSchema = z.object({
  body: z.object({
    shareholderId: z.string().optional().nullable(),
    shareholderName: z.string().min(1, "Shareholder name is required").trim(),
    phone: z.string().min(1, "Phone number is required").trim(),
    email: z.string().trim().optional().default(""),
    address: z.string().trim().optional().default(""),
    nidOrRegNo: z.string().trim().optional().default(""),
    equityAmount: z.coerce.number().positive("Equity amount must be greater than 0"),
    depositToBank: z.string().optional().nullable(),
    joinDate: z.string().optional(),
    notes: z.string().trim().optional().default(""),
  }),
});

const updateShareholderInfoValidationSchema = z.object({
  body: z.object({
    shareholderName: z.string().trim().optional(),
    phone: z.string().trim().optional(),
    email: z.string().trim().optional(),
    address: z.string().trim().optional(),
    nidOrRegNo: z.string().trim().optional(),
    notes: z.string().trim().optional(),
    isActive: z.boolean().optional(),
  }),
});

const sellShareValidationSchema = z.object({
  body: z.object({
    date: z.string().optional(),
    sellerId: z.string().min(1, "Seller shareholder is required"),
    buyerType: z.enum(["existing", "new"]).default("existing"),
    buyerId: z.string().optional().nullable(),
    buyerName: z.string().trim().optional().default(""),
    buyerPhone: z.string().trim().optional().default(""),
    buyerEmail: z.string().trim().optional().default(""),
    buyerAddress: z.string().trim().optional().default(""),
    buyerNidOrRegNo: z.string().trim().optional().default(""),
    sellPercentage: z.coerce
      .number()
      .positive("Sell percentage must be greater than 0")
      .max(100, "Sell percentage cannot exceed 100%"),
    salePrice: z.coerce.number().min(0).optional().default(0),
    notes: z.string().trim().optional().default(""),
  }),
});

export const EquityValidation = {
  addShareholderEquityValidationSchema,
  updateShareholderInfoValidationSchema,
  sellShareValidationSchema,
};