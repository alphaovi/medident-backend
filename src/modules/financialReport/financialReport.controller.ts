import { Response } from "express";
import { AuthRequest } from "../../middlewares/auth.middleware.js";
import { FinancialReportService } from "./financialReport.service.js";

const getProfitAndLossReport = async (req: AuthRequest, res: Response) => {
  try {
    const fromDate = req.query.fromDate ? String(req.query.fromDate) : undefined;
    const toDate = req.query.toDate ? String(req.query.toDate) : undefined;

    const result = await FinancialReportService.getProfitAndLossReportFromDB({
      fromDate,
      toDate,
    });

    return res.status(200).json({
      success: true,
      message: "Profit & Loss report generated successfully",
      data: result,
    });
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      message: error?.message || "Failed to generate Profit & Loss report",
    });
  }
};

export const FinancialReportController = {
  getProfitAndLossReport,
};