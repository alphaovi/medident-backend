import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string()
  .refine((val) => mongoose.isValidObjectId(val), {
    message: "Invalid MongoDB ObjectId",
  });

export const getLiabilityListQueryValidationSchema = z.object({
  query: z.object({
    user: objectIdSchema.optional(),
    bankAccount: objectIdSchema.optional(),
    liabilityGroup: objectIdSchema.optional(),
    liabilitySubgroup: objectIdSchema.optional(),
    liabilitySource: objectIdSchema.optional(),
    liabilityType: z.enum(["loan", "payable", "asset_due"]).optional(),
    status: z.enum(["due", "partial", "paid"]).optional(),
    onlyDue: z.enum(["true", "false"]).optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
    searchTerm: z.string().trim().optional(),
  }),
});

export const getDueLiabilitiesQueryValidationSchema = z.object({
  query: z.object({
    user: objectIdSchema.optional(),
    liabilitySource: objectIdSchema.optional(),
    liabilityType: z.enum(["loan", "payable", "asset_due"]).optional(),
  }),
});

export const getSourceWiseReportQueryValidationSchema = z.object({
  query: z.object({
    user: objectIdSchema.optional(),
    liabilitySource: objectIdSchema.optional(),
    liabilityType: z.enum(["loan", "payable", "asset_due"]).optional(),
    status: z.enum(["due", "partial", "paid"]).optional(),
    onlyDue: z.enum(["true", "false"]).optional(),
    fromDate: z.string().optional(),
    toDate: z.string().optional(),
  }),
});

export const getLiabilityLedgerValidationSchema = z.object({
  params: z.object({
    id: z
      .string({ required_error: "Liability ID is required" })
      .refine((val) => mongoose.isValidObjectId(val), {
        message: "Invalid Liability ObjectId",
      }),
  }),
});