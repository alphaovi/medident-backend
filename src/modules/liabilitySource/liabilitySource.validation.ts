import { Request, Response, NextFunction } from "express";

export interface ICreateLiabilitySourcePayload {
  sourceName: string;
  description?: string;
  isActive?: boolean;
}

export interface IUpdateLiabilitySourcePayload {
  sourceName?: string;
  description?: string;
  isActive?: boolean;
}

const validateCreateSource = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const { sourceName, description, isActive }: ICreateLiabilitySourcePayload =
    req.body || {};

  if (!sourceName || typeof sourceName !== "string" || sourceName.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: "Valid sourceName (minimum 2 characters) is required",
    });
  }

  if (description !== undefined && typeof description !== "string") {
    return res.status(400).json({
      success: false,
      message: "Description must be a string",
    });
  }

  if (isActive !== undefined && typeof isActive !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "isActive must be a boolean value",
    });
  }

  req.body.sourceName = sourceName.trim();
  if (description !== undefined) req.body.description = description.trim();
  next();
};

const validateUpdateSource = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const { sourceName, description, isActive }: IUpdateLiabilitySourcePayload =
    req.body || {};

  if (
    sourceName !== undefined &&
    (typeof sourceName !== "string" || sourceName.trim().length < 2)
  ) {
    return res.status(400).json({
      success: false,
      message: "sourceName must be at least 2 characters",
    });
  }

  if (description !== undefined && typeof description !== "string") {
    return res.status(400).json({
      success: false,
      message: "Description must be a string",
    });
  }

  if (isActive !== undefined && typeof isActive !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "isActive must be a boolean value",
    });
  }

  if (sourceName !== undefined) req.body.sourceName = sourceName.trim();
  if (description !== undefined) req.body.description = description.trim();
  next();
};

export const LiabilitySourceValidation = {
  validateCreateSource,
  validateUpdateSource,
};