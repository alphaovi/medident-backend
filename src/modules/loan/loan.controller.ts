import { Request, Response } from "express";
import { LoanService } from "./loan.service.js";

const createLoan = async (req: Request, res: Response) => {
  try {
    const result = await LoanService.createLoanIntoDB(req.body);
    res.status(201).json({
      success: true,
      message: "Loan created and bank balance deducted successfully!",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to create loan",
    });
  }
};

const getAllLoans = async (req: Request, res: Response) => {
  try {
    const result = await LoanService.getAllLoansFromDB(req.query);
    res.status(200).json({
      success: true,
      message: "Loans fetched successfully!",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch loans",
    });
  }
};

const getSingleLoan = async (req: Request, res: Response) => {
  try {
    const result = await LoanService.getSingleLoanFromDB(req.params.id);
    res.status(200).json({
      success: true,
      message: "Loan fetched successfully!",
      data: result,
    });
  } catch (error: any) {
    res.status(404).json({
      success: false,
      message: error.message || "Loan not found",
    });
  }
};

const updateLoan = async (req: Request, res: Response) => {
  try {
    const result = await LoanService.updateLoanIntoDB(req.params.id, req.body);
    res.status(200).json({
      success: true,
      message: "Loan updated successfully!",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to update loan",
    });
  }
};

const addLoanPayment = async (req: Request, res: Response) => {
  try {
    const result = await LoanService.addLoanPaymentIntoDB(
      req.params.id,
      req.body
    );
    res.status(200).json({
      success: true,
      message: "Loan repayment recorded successfully!",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to record repayment",
    });
  }
};

const deleteLoan = async (req: Request, res: Response) => {
  try {
    const result = await LoanService.deleteLoanFromDB(req.params.id);
    res.status(200).json({
      success: true,
      message: "Loan deleted successfully!",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to delete loan",
    });
  }
};

export const LoanController = {
  createLoan,
  getAllLoans,
  getSingleLoan,
  updateLoan,
  addLoanPayment,
  deleteLoan,
};