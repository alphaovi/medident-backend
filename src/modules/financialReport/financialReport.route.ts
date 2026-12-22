import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import { FinancialReportController } from "./financialReport.controller.js";

const router = Router();

// GET /api/v1/financial-reports/profit-loss?fromDate=2026-01-01&toDate=2026-12-31
router.get(
  "/profit-loss",
  verifyJWT,
  FinancialReportController.getProfitAndLossReport
);

export const FinancialReportRoutes = router;