import { Router } from "express";
import { EquityController } from "./equity.controller.js";

const router = Router();

router.post("/", EquityController.addShareholderEquity);
router.get("/", EquityController.getAllShareholders);

router.post("/sell-share", EquityController.sellShare);
router.get("/transfers", EquityController.getAllShareTransfers);

router.patch("/:id", EquityController.updateShareholderInfo);
router.delete("/:id", EquityController.deleteShareholderEquity);

export const EquityRoutes = router;