import { Request, Response } from "express";
import mongoose from "mongoose";
import { LiabilitySubgroupService } from "./liabilitySubgroup.service.js";

const createLiabilitySubgroup = async (req: Request, res: Response) => {
  try {
    const result = await LiabilitySubgroupService.createLiabilitySubgroupIntoDB(
      req.body
    );
    res.status(201).json({
      success: true,
      message: "Liability sub-group created successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to create liability sub-group",
    });
  }
};

const getAllLiabilitySubgroups = async (req: Request, res: Response) => {
  try {
    const result = await LiabilitySubgroupService.getAllLiabilitySubgroupsFromDB(
      req.query
    );
    res.status(200).json({
      success: true,
      message: "Liability sub-groups retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve liability sub-groups",
    });
  }
};

const getSingleLiabilitySubgroup = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: "Liability sub-group not found",
      });
    }
    const result = await LiabilitySubgroupService.getSingleLiabilitySubgroupFromDB(
      id
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability sub-group not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability sub-group retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to retrieve liability sub-group",
    });
  }
};

const getSubgroupsByGroup = async (req: Request, res: Response) => {
  try {
    const { groupId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(groupId)) {
      return res.status(200).json({
        success: true,
        message: "No sub-groups found for invalid group ID",
        data: [],
      });
    }
    const result = await LiabilitySubgroupService.getSubgroupsByGroupIdFromDB(
      groupId
    );
    res.status(200).json({
      success: true,
      message: "Sub-groups retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to retrieve sub-groups",
    });
  }
};

const updateLiabilitySubgroup = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: "Liability sub-group not found",
      });
    }
    const result = await LiabilitySubgroupService.updateLiabilitySubgroupIntoDB(
      id,
      req.body
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability sub-group not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability sub-group updated successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to update liability sub-group",
    });
  }
};

const deleteLiabilitySubgroup = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: "Liability sub-group not found",
      });
    }
    const result = await LiabilitySubgroupService.deleteLiabilitySubgroupFromDB(
      id
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability sub-group not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability sub-group deleted successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to delete liability sub-group",
    });
  }
};

export const LiabilitySubgroupController = {
  createLiabilitySubgroup,
  getAllLiabilitySubgroups,
  getSingleLiabilitySubgroup,
  getSubgroupsByGroup,
  updateLiabilitySubgroup,
  deleteLiabilitySubgroup,
};