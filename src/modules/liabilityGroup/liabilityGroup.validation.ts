import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string({ required_error: "ObjectId is required" })
  .refine((val) => mongoose.isValidObjectId(val), {
    message: "Invalid MongoDB ObjectId",
  });

export const createLiabilityGroupValidationSchema = z.object({
  body: z.object({
    groupName: z
      .string({ required_error: "Liability group name is required" })
      .trim()
      .min(2, "Group name must be at least 2 characters long")
      .max(100, "Group name must not exceed 100 characters"),
    description: z.string().trim().max(300).optional().default(""),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateLiabilityGroupValidationSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    groupName: z
      .string()
      .trim()
      .min(2, "Group name must be at least 2 characters long")
      .max(100, "Group name must not exceed 100 characters")
      .optional(),
    description: z.string().trim().max(300).optional(),
    isActive: z.boolean().optional(),
  }),
});