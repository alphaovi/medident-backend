import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string({ required_error: "ObjectId is required" })
  .refine((val) => mongoose.isValidObjectId(val), {
    message: "Invalid MongoDB ObjectId",
  });

const paidItemSchema = z.object({
  liabilityId: objectIdSchema,
  principalPaid: z.coerce.number().min(0).default(0),
  interestPaid: z.coerce.number().min(0).default(0),
  amount: z.coerce.number().min(0).optional(),
  note: z.string().trim().optional().default(""),
});

export const createPaidLiabilityValidationSchema = z.object({
  body: z.object({
    paymentDate: z.union([z.string(), z.date()]).optional(),
    paidBy: objectIdSchema,
    paidFrom: objectIdSchema,
    items: z
      .array(paidItemSchema)
      .min(1, "Select at least one liability to pay"),
    receiptUrl: z.string().trim().optional().default(""),
    note: z.string().trim().optional().default(""),
  }),
});

export const updatePaidLiabilityValidationSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    paymentDate: z.union([z.string(), z.date()]).optional(),
    receiptUrl: z.string().trim().optional(),
    note: z.string().trim().optional(),
  }),
});