// assetLiability.route.ts
import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import { AssetLiabilityController } from "./assetLiability.controller.js";

const router = Router();

router.get("/", verifyJWT, AssetLiabilityController.getAllAssetLiabilities);
router.post("/:id/pay", verifyJWT, AssetLiabilityController.payAssetLiability);
router.delete("/:id/payments/:paymentId", verifyJWT, AssetLiabilityController.reversePayment);

export const AssetLiabilityRoutes = router;