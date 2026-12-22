// assetLiability.controller.ts
import { Response } from "express";
import { AuthRequest } from "../../middlewares/auth.middleware.js";
import { AssetLiabilityService } from "./assetLiability.service.js";

const getAllAssetLiabilities = async (req: AuthRequest, res: Response) => {
  try {
    const result = await AssetLiabilityService.getAllAssetLiabilitiesFromDB(req.query);
    res.status(200).json({ success: true, message: "Asset liabilities retrieved", data: result });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error?.message || "Failed to fetch asset liabilities" });
  }
};

const payAssetLiability = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: "Unauthorized" });
    const result = await AssetLiabilityService.payAssetLiabilityIntoDB(req.params.id, req.body, req.user);
    res.status(200).json({ success: true, message: "Asset liability payment recorded", data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error?.message || "Failed to record payment" });
  }
};

const reversePayment = async (req: AuthRequest, res: Response) => {
  try {
    const result = await AssetLiabilityService.reverseAssetLiabilityPaymentFromDB(req.params.id, req.params.paymentId);
    res.status(200).json({ success: true, message: "Payment reversed", data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error?.message || "Failed to reverse payment" });
  }
};

export const AssetLiabilityController = {
  getAllAssetLiabilities,
  payAssetLiability,
  reversePayment,
};