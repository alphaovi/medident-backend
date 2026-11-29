import { Request, Response } from "express";
import { LiabilitySourceService } from "./liabilitySource.service.js";

const createSource = async (req: Request, res: Response) => {
  try {
    const result = await LiabilitySourceService.createSourceIntoDB(req.body);
    res.status(201).json({
      success: true,
      message: "Liability source created successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to create liability source",
    });
  }
};

const getAllSources = async (req: Request, res: Response) => {
  try {
    const result = await LiabilitySourceService.getAllSourcesFromDB(req.query);
    res.status(200).json({
      success: true,
      message: "Liability sources retrieved successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || "Failed to retrieve liability sources",
    });
  }
};

const updateSource = async (req: Request, res: Response) => {
  try {
    const result = await LiabilitySourceService.updateSourceIntoDB(
      req.params.id,
      req.body
    );
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability source not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability source updated successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to update liability source",
    });
  }
};

const deleteSource = async (req: Request, res: Response) => {
  try {
    const result = await LiabilitySourceService.deleteSourceFromDB(req.params.id);
    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Liability source not found",
      });
    }
    res.status(200).json({
      success: true,
      message: "Liability source deleted successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error?.message || "Failed to delete liability source",
    });
  }
};

export const LiabilitySourceController = {
  createSource,
  getAllSources,
  updateSource,
  deleteSource,
};