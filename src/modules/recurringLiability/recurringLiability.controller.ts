import { Response } from "express";
import { AuthRequest } from "../../middlewares/auth.middleware.js";
import { RecurringLiabilityService } from "./recurringLiability.service.js";

const createRecurringLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result = await RecurringLiabilityService.createRecurringLiabilityIntoDB(
      req.body,
      req.user
    );
    res.status(201).json({
      success: true,
      message: "Recurring monthly liability template created successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to create recurring liability",
    });
  }
};

const generateMonthlyBillsNow = async (_req: AuthRequest, res: Response) => {
  try {
    const result =
      await RecurringLiabilityService.generateDueRecurringLiabilitiesForCurrentMonth();
    res.status(200).json({
      success: true,
      message: `${result.generatedCount} monthly bill(s) generated for ${result.month}`,
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to generate monthly bills",
    });
  }
};

const getAllRecurringLiabilities = async (req: AuthRequest, res: Response) => {
  try {
    const result =
      await RecurringLiabilityService.getAllRecurringLiabilitiesFromDB(
        req.query
      );
    res.status(200).json({
      success: true,
      message: "Recurring liabilities retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve recurring liabilities",
    });
  }
};

const getSingleRecurringLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result =
      await RecurringLiabilityService.getSingleRecurringLiabilityFromDB(
        req.params.id
      );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Recurring liability template not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Recurring liability retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to retrieve recurring liability",
    });
  }
};

const updateRecurringLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result =
      await RecurringLiabilityService.updateRecurringLiabilityIntoDB(
        req.params.id,
        req.body
      );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Recurring liability template not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Recurring liability updated successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to update recurring liability",
    });
  }
};

const deleteRecurringLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result =
      await RecurringLiabilityService.deleteRecurringLiabilityFromDB(
        req.params.id
      );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Recurring liability template not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Recurring liability deleted successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to delete recurring liability",
    });
  }
};

export const RecurringLiabilityController = {
  createRecurringLiability,
  generateMonthlyBillsNow,
  getAllRecurringLiabilities,
  getSingleRecurringLiability,
  updateRecurringLiability,
  deleteRecurringLiability,
};