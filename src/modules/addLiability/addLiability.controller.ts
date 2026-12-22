import { Response } from "express";
import { AuthRequest } from "../../middlewares/auth.middleware.js";
import { AddLiabilityService } from "./addLiability.service.js";

const getUserBankAccounts = async (req: AuthRequest, res: Response) => {
  try {
    const result = await AddLiabilityService.getUserBankAccountsFromDB(
      req.params.userId
    );
    res.status(200).json({
      success: true,
      message: "User bank accounts fetched successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to fetch user bank accounts",
    });
  }
};

const createAddLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result = await AddLiabilityService.createAddLiabilityIntoDB(
      req.body,
      req.user
    );
    res.status(201).json({
      success: true,
      message: "Liability added successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to add liability",
    });
  }
};

const addInterestToLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result = await AddLiabilityService.addInterestToLiabilityIntoDB(
      req.params.id,
      req.body,
      req.user
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability record not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Bank interest added to liability successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to add interest to liability",
    });
  }
};

const getAllAddLiabilities = async (req: AuthRequest, res: Response) => {
  try {
    const result = await AddLiabilityService.getAllAddLiabilitiesFromDB(
      req.query
    );
    res.status(200).json({
      success: true,
      message: "Liabilities retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve liabilities",
    });
  }
};

const getSingleAddLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result = await AddLiabilityService.getSingleAddLiabilityFromDB(
      req.params.id
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability record not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability record retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to retrieve liability record",
    });
  }
};

const updateAddLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result = await AddLiabilityService.updateAddLiabilityIntoDB(
      req.params.id,
      req.body
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability record not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability updated successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to update liability",
    });
  }
};

const deleteAddLiability = async (req: AuthRequest, res: Response) => {
  try {
    const result = await AddLiabilityService.deleteAddLiabilityFromDB(
      req.params.id
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability record not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability deleted successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to delete liability",
    });
  }
};

export const AddLiabilityController = {
  getUserBankAccounts,
  createAddLiability,
  addInterestToLiability,
  getAllAddLiabilities,
  getSingleAddLiability,
  updateAddLiability,
  deleteAddLiability,
};