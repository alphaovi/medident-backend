import { Response } from "express";
import { AuthRequest } from "../../middlewares/auth.middleware.js";
import { PaidLiabilityService } from "./paidLiability.service.js";

const createPaidLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result = await PaidLiabilityService.createPaidLiabilityIntoDB(
      req.body,
      req.user
    );
    res.status(201).json({
      success: true,
      message: "Liability payment recorded successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to record liability payment",
    });
  }
};

const getAllPaidLiabilities = async (req: AuthRequest, res: Response) => {
  try {
    const result = await PaidLiabilityService.getAllPaidLiabilitiesFromDB(
      req.query
    );
    res.status(200).json({
      success: true,
      message: "Paid liabilities retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve paid liabilities",
    });
  }
};

const getSinglePaidLiability = async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const result = await PaidLiabilityService.getSinglePaidLiabilityFromDB(id);
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Paid liability record not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Paid liability record retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to retrieve paid liability record",
    });
  }
};

const updatePaidLiability = async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const result = await PaidLiabilityService.updatePaidLiabilityIntoDB(
      id,
      req.body
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Paid liability record not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Paid liability updated successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to update paid liability",
    });
  }
};

const deletePaidLiability = async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const result = await PaidLiabilityService.deletePaidLiabilityFromDB(id);
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Paid liability record not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Paid liability deleted and reversed successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to delete paid liability",
    });
  }
};

export const PaidLiabilityController = {
  createPaidLiability,
  getAllPaidLiabilities,
  getSinglePaidLiability,
  updatePaidLiability,
  deletePaidLiability,
};