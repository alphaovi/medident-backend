import { Request, Response } from "express";
import { LiabilityGroupService } from "./liabilityGroup.service.js";

const createLiabilityGroup = async (req: Request, res: Response) => {
  try {
    const result = await LiabilityGroupService.createLiabilityGroupIntoDB(
      req.body
    );
    res.status(201).json({
      success: true,
      message: "Liability group created successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to create liability group",
    });
  }
};

const getAllLiabilityGroups = async (req: Request, res: Response) => {
  try {
    const result = await LiabilityGroupService.getAllLiabilityGroupsFromDB(
      req.query
    );
    res.status(200).json({
      success: true,
      message: "Liability groups retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve liability groups",
    });
  }
};

const getSingleLiabilityGroup = async (req: Request, res: Response) => {
  try {
    const result = await LiabilityGroupService.getSingleLiabilityGroupFromDB(
      req.params.id
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability group not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability group retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to retrieve liability group",
    });
  }
};

const updateLiabilityGroup = async (req: Request, res: Response) => {
  try {
    const result = await LiabilityGroupService.updateLiabilityGroupIntoDB(
      req.params.id,
      req.body
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability group not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability group updated successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to update liability group",
    });
  }
};

const deleteLiabilityGroup = async (req: Request, res: Response) => {
  try {
    const result = await LiabilityGroupService.deleteLiabilityGroupFromDB(
      req.params.id
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability group not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability group deleted successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to delete liability group",
    });
  }
};

export const LiabilityGroupController = {
  createLiabilityGroup,
  getAllLiabilityGroups,
  getSingleLiabilityGroup,
  updateLiabilityGroup,
  deleteLiabilityGroup,
};