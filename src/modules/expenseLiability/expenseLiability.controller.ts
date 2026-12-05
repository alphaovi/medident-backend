// expenseLiability.controller.ts
import { Response } from "express";
import { AuthRequest } from "../../middlewares/auth.middleware.js";
import { ExpenseLiabilityService } from "./expenseLiability.service.js";

const createExpenseLiability = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: "Unauthorized" });
    const result = await ExpenseLiabilityService.createExpenseLiabilityIntoDB(req.body, req.user);
    res.status(201).json({
      success: true,
      message: "Expense liability added & synced to Expenses",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error?.message || "Failed to create expense liability" });
  }
};

const getAllExpenseLiabilities = async (req: AuthRequest, res: Response) => {
  try {
    const result = await ExpenseLiabilityService.getAllExpenseLiabilitiesFromDB(req.query);
    res.status(200).json({ success: true, message: "Expense liabilities retrieved", data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error?.message || "Failed to fetch expense liabilities" });
  }
};

const payExpenseLiability = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: "Unauthorized" });
    const result = await ExpenseLiabilityService.payExpenseLiabilityIntoDB(req.params.id, req.body, req.user);
    res.status(200).json({ success: true, message: "Expense liability payment recorded", data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error?.message || "Failed to record payment" });
  }
};

const reversePayment = async (req: AuthRequest, res: Response) => {
  try {
    const result = await ExpenseLiabilityService.reverseExpenseLiabilityPaymentFromDB(req.params.id, req.params.paymentId);
    res.status(200).json({ success: true, message: "Payment reversed", data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error?.message || "Failed to reverse payment" });
  }
};

const deleteExpenseLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result = await ExpenseLiabilityService.deleteExpenseLiabilityFromDB(req.params.id);
    res.status(200).json({ success: true, message: "Expense liability deleted", data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error?.message || "Failed to delete expense liability" });
  }
};

export const ExpenseLiabilityController = {
  createExpenseLiability,
  getAllExpenseLiabilities,
  payExpenseLiability,
  reversePayment,
  deleteExpenseLiability,
};