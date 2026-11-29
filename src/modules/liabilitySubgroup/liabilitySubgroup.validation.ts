import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string({ required_error: "ObjectId is required" })
  .refine((val) => mongoose.isValidObjectId(val), {
    message: "Invalid MongoDB ObjectId",
  });

export const createLiabilitySubgroupValidationSchema = z.object({
  body: z.object({
    groupId: objectIdSchema,
    subGroupName: z
      .string({ required_error: "Liability sub-group name is required" })
      .trim()
      .min(2, "Sub-group name must be at least 2 characters long")
      .max(100, "Sub-group name must not exceed 100 characters"),
    description: z.string().trim().max(300).optional().default(""),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateLiabilitySubgroupValidationSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    groupId: objectIdSchema.optional(),
    subGroupName: z
      .string()
      .trim()
      .min(2, "Sub-group name must be at least 2 characters long")
      .max(100, "Sub-group name must not exceed 100 characters")
      .optional(),
    description: z.string().trim().max(300).optional(),
    isActive: z.boolean().optional(),
  }),
});