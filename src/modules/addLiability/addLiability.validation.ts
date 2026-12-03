import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string({ required_error: "ObjectId is required" })
  .refine((val) => mongoose.isValidObjectId(val), {
    message: "Invalid MongoDB ObjectId",
  });

export const createAddLiabilityValidationSchema = z.object({
  body: z.object({
    date: z.union([z.string(), z.date()]).optional(),
    liabilityGroup: objectIdSchema,
    liabilitySubgroup: objectIdSchema,
    liabilityType: z
      .enum(["loan", "payable", "asset_due"])
      .optional()
      .default("loan"),
    liabilitySource: objectIdSchema,
    sourceDetails: z.string().trim().min(1, "Purpose / source details are required"),
    user: objectIdSchema,
    bankAccount: objectIdSchema.optional().nullable(),
    expenseGroup: objectIdSchema.optional().nullable(),
    expenseType: objectIdSchema.optional().nullable(),
    assetRecordId: objectIdSchema.optional().nullable(),
    principalAmount: z.coerce
      .number({ required_error: "Amount is required" })
      .positive("Amount must be greater than 0"),
    interestMode: z.enum(["none", "percentage", "fixed"]).optional().default("none"),
    interestValue: z.coerce.number().min(0).optional().default(0),
    initialStatus: z.enum(["due", "partial", "paid"]).optional().default("due"),
    initialPaidPrincipal: z.coerce.number().min(0).optional().default(0),
    initialPaidInterest: z.coerce.number().min(0).optional().default(0),
    paidFromBank: objectIdSchema.optional().nullable(),
    note: z.string().trim().optional().default(""),
  }),
});

export const updateAddLiabilityValidationSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    date: z.union([z.string(), z.date()]).optional(),
    liabilityGroup: objectIdSchema.optional(),
    liabilitySubgroup: objectIdSchema.optional(),
    liabilitySource: objectIdSchema.optional(),
    sourceDetails: z.string().trim().min(1).optional(),
    expenseGroup: objectIdSchema.optional().nullable(),
    expenseType: objectIdSchema.optional().nullable(),
    principalAmount: z.coerce.number().min(0).optional(),
    interestMode: z.enum(["none", "percentage", "fixed"]).optional(),
    interestValue: z.coerce.number().min(0).optional(),
    note: z.string().trim().optional(),
  }),
});

export const addInterestToLiabilityValidationSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    date: z.union([z.string(), z.date()]).optional(),
    amount: z.coerce
      .number({ required_error: "Interest amount is required" })
      .positive("Interest amount must be greater than 0"),
    note: z.string().trim().optional().default(""),
  }),
});