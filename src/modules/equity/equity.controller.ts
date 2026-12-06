import { Response } from "express";
import { EquityService } from "./equity.service.js";
import { AuthRequest } from "../../middlewares/auth.middleware.js";

const addShareholderEquity = async (req: AuthRequest, res: Response) => {
  try {
    const result = await EquityService.addShareholderEquityIntoDB(
      req.body,
      req.user
    );
    res.status(201).json({
      success: true,
      message: "Shareholder equity added & share percentages updated successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(error?.statusCode || 400).json({
      success: false,
      message: error?.message || "Failed to add shareholder equity",
    });
  }
};

const getAllShareholders = async (req: AuthRequest, res: Response) => {
  try {
    const result = await EquityService.getAllShareholdersFromDB();
    res.status(200).json({
      success: true,
      message: "Shareholders equity retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve shareholders equity",
    });
  }
};

const updateShareholderInfo = async (req: AuthRequest, res: Response) => {
  try {
    const result = await EquityService.updateShareholderInfoIntoDB(
      req.params.id,
      req.body
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Shareholder not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Shareholder info updated successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(error?.statusCode || 400).json({
      success: false,
      message: error?.message || "Failed to update shareholder info",
    });
  }
};

const sellShare = async (req: AuthRequest, res: Response) => {
  try {
    const result = await EquityService.sellShareBetweenShareholdersIntoDB(
      req.body,
      req.user
    );
    res.status(201).json({
      success: true,
      message: "Share transferred successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(error?.statusCode || 400).json({
      success: false,
      message: error?.message || "Failed to sell/transfer share",
    });
  }
};

const getAllShareTransfers = async (req: AuthRequest, res: Response) => {
  try {
    const result = await EquityService.getAllShareTransfersFromDB();
    res.status(200).json({
      success: true,
      message: "Share transfer history retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve share transfers",
    });
  }
};

const deleteShareholderEquity = async (req: AuthRequest, res: Response) => {
  try {
    const result = await EquityService.deleteShareholderEquityFromDB(
      req.params.id
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Shareholder not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Shareholder deleted & percentages recalculated",
      data: result,
    });
  } catch (error: any) {
    res.status(error?.statusCode || 400).json({
      success: false,
      message: error?.message || "Failed to delete shareholder",
    });
  }
};

export const EquityController = {
  addShareholderEquity,
  getAllShareholders,
  updateShareholderInfo,
  sellShare,
  getAllShareTransfers,
  deleteShareholderEquity,
};