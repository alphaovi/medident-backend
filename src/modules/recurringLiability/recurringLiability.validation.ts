import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string({ required_error: "ObjectId is required" })
  .refine((val) => mongoose.isValidObjectId(val), {
    message: "Invalid MongoDB ObjectId",
  });

export const createRecurringLiabilityValidationSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2, "Title is required"),
    liabilityGroup: objectIdSchema,
    liabilitySubgroup: objectIdSchema,
    liabilitySource: z
      .enum(["Service", "Supplier", "Cash", "Bank"])
      .optional()
      .default("Service"),
    sourceDetails: z.string().trim().min(1, "Source details are required"),
    user: objectIdSchema,
    expenseGroup: objectIdSchema.optional().nullable(),
    expenseType: objectIdSchema.optional().nullable(),
    defaultAmount: z.coerce.number().min(0).optional().default(0),
    billingDayOfMonth: z.coerce.number().int().min(1).max(28).default(1),
    isActive: z.boolean().optional().default(true),
    note: z.string().trim().optional().default(""),
  }),
});

export const updateRecurringLiabilityValidationSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    title: z.string().trim().min(2).optional(),
    liabilityGroup: objectIdSchema.optional(),
    liabilitySubgroup: objectIdSchema.optional(),
    liabilitySource: z.enum(["Service", "Supplier", "Cash", "Bank"]).optional(),
    sourceDetails: z.string().trim().min(1).optional(),
    user: objectIdSchema.optional(),
    expenseGroup: objectIdSchema.optional().nullable(),
    expenseType: objectIdSchema.optional().nullable(),
    defaultAmount: z.coerce.number().min(0).optional(),
    billingDayOfMonth: z.coerce.number().int().min(1).max(28).optional(),
    isActive: z.boolean().optional(),
    note: z.string().trim().optional(),
  }),
});