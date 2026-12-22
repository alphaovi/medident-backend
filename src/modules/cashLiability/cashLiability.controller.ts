// cashLiability.controller.ts
import { Response } from "express";
import { AuthRequest } from "../../middlewares/auth.middleware.js";
import { CashLiabilityService } from "./cashLiability.service.js";

const createCashLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result = await CashLiabilityService.createCashLiabilityIntoDB(req.body, req.user);
    res.status(201).json({ success: true, message: "Cash liability created successfully", data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error?.message || "Failed to create cash liability" });
  }
};

const getAllCashLiabilities = async (req: AuthRequest, res: Response) => {
  try {
    const result = await CashLiabilityService.getAllCashLiabilitiesFromDB(req.query);
    res.status(200).json({ success: true, message: "Cash liabilities retrieved", data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error?.message || "Failed to fetch cash liabilities" });
  }
};

const payCashLiability = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: "Unauthorized" });
    const result = await CashLiabilityService.payCashLiabilityIntoDB(req.params.id, req.body, req.user);
    res.status(200).json({ success: true, message: "Cash liability payment recorded", data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error?.message || "Failed to record payment" });
  }
};

const reversePayment = async (req: AuthRequest, res: Response) => {
  try {
    const result = await CashLiabilityService.reverseCashLiabilityPaymentFromDB(req.params.id, req.params.paymentId);
    res.status(200).json({ success: true, message: "Payment reversed", data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error?.message || "Failed to reverse payment" });
  }
};

const deleteCashLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result = await CashLiabilityService.deleteCashLiabilityFromDB(req.params.id);
    res.status(200).json({ success: true, message: "Cash liability deleted", data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error?.message || "Failed to delete cash liability" });
  }
};

export const CashLiabilityController = {
  createCashLiability,
  getAllCashLiabilities,
  payCashLiability,
  reversePayment,
  deleteCashLiability,
};