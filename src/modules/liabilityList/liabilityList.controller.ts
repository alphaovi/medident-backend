import { Response } from "express";
import { AuthRequest } from "../../middlewares/auth.middleware.js";
import { LiabilityListService } from "./liabilityList.service.js";

const getLiabilityListWithSummary = async (req: AuthRequest, res: Response) => {
  try {
    const result =
      await LiabilityListService.getLiabilityListWithSummaryFromDB(req.query);
    res.status(200).json({
      success: true,
      message: "Liability list and summary retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve liability list",
    });
  }
};

const getDueLiabilitiesForPayment = async (req: AuthRequest, res: Response) => {
  try {
    const result =
      await LiabilityListService.getDueLiabilitiesForPaymentFromDB(req.query);
    res.status(200).json({
      success: true,
      message: "Due liabilities retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve due liabilities",
    });
  }
};

const getSourceWiseLiabilityReport = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const result =
      await LiabilityListService.getSourceWiseLiabilityReportFromDB(req.query);
    res.status(200).json({
      success: true,
      message: "Source-wise liability report retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve source-wise report",
    });
  }
};

const getSingleLiabilityLedger = async (req: AuthRequest, res: Response) => {
  try {
    const result = await LiabilityListService.getSingleLiabilityLedgerFromDB(
      req.params.id
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability ledger not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability ledger retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to retrieve liability ledger",
    });
  }
};

export const LiabilityListController = {
  getLiabilityListWithSummary,
  getDueLiabilitiesForPayment,
  getSourceWiseLiabilityReport,
  getSingleLiabilityLedger,
};