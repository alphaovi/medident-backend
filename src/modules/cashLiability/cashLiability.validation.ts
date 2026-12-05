import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string({ required_error: "ObjectId is required" })
  .refine((val) => mongoose.isValidObjectId(val), {
    message: "Invalid MongoDB ObjectId",
  });

export const createCashLiabilityValidationSchema = z.object({
  body: z
    .object({
      date: z.union([z.string(), z.date()]).optional(),
      liabilityGroup: objectIdSchema,
      liabilitySubgroup: objectIdSchema,
      depositUser: objectIdSchema,
      depositBankAccount: objectIdSchema,
      amount: z.coerce
        .number({ required_error: "Amount is required" })
        .positive("Amount must be greater than 0"),
      interestMode: z.enum(["none", "percentage", "fixed"]).optional().default("none"),
      interestValue: z.coerce.number().min(0).optional().default(0),
      notes: z.string().trim().optional().default(""),
    })
    .refine(
      (data) => {
        if (data.interestMode !== "none") {
          return Number(data.interestValue) > 0;
        }
        return true;
      },
      {
        message: "Interest amount/percentage must be greater than 0 when interest mode is selected",
        path: ["interestValue"],
      }
    ),
});

export const payCashLiabilityValidationSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    bankAccount: objectIdSchema,
    paidAmount: z.coerce
      .number({ required_error: "Paid amount is required" })
      .positive("Paid amount must be greater than 0"),
    date: z.union([z.string(), z.date()]).optional(),
    note: z.string().trim().optional().default(""),
  }),
});

export const CashLiabilityValidation = {
  createCashLiabilityValidationSchema,
  payCashLiabilityValidationSchema,
};