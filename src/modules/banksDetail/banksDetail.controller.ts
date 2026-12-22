import { Response, NextFunction } from "express";
import { AuthRequest } from "../../middlewares/auth.middleware.js";
import { BanksDetailServices } from "./banksDetail.service.js";

const createBankDetail = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const result = await BanksDetailServices.createBankDetailIntoDB(req.body, req.user);
    return res.status(201).json({
      success: true,
      message: "Bank detail created successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getAllBankDetails = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const result = await BanksDetailServices.getAllBankDetailsFromDB(req.user, req.query);
    return res.status(200).json({
      success: true,
      message: "Bank details fetched successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getSingleBankDetail = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const id = String(req.params.id);
    const result = await BanksDetailServices.getSingleBankDetailFromDB(id);
    return res.status(200).json({
      success: true,
      message: "Bank detail fetched successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getBankTransactions = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const id = String(req.params.id);
    const result = await BanksDetailServices.getBankTransactionsFromDB(id, req.query);
    return res.status(200).json({
      success: true,
      message: "Bank transactions fetched successfully",
      meta: result.meta,
      data: result.data,
    });
  } catch (error) {
    next(error);
  }
};

const getAllBankTransactions = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const result = await BanksDetailServices.getAllBankTransactionsFromDB(req.user, req.query);
    return res.status(200).json({
      success: true,
      message: "All bank transactions fetched successfully",
      meta: result.meta,
      data: result.data,
    });
  } catch (error) {
    next(error);
  }
};

const updateBankDetail = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const id = String(req.params.id);
    const result = await BanksDetailServices.updateBankDetailIntoDB(id, req.body);
    return res.status(200).json({
      success: true,
      message: "Bank detail updated successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const deleteBankDetail = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    const id = String(req.params.id);
    const result = await BanksDetailServices.deleteBankDetailFromDB(id);
    return res.status(200).json({
      success: true,
      message: "Bank detail deleted successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const BanksDetailControllers = {
  createBankDetail,
  getAllBankDetails,
  getSingleBankDetail,
  getBankTransactions,
  getAllBankTransactions,
  updateBankDetail,
  deleteBankDetail,
};