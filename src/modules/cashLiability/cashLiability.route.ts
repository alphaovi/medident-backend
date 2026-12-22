// cashLiability.route.ts
import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import { CashLiabilityController } from "./cashLiability.controller.js";

const router = Router();

router.post("/", verifyJWT, CashLiabilityController.createCashLiability);
router.get("/", verifyJWT, CashLiabilityController.getAllCashLiabilities);
router.post("/:id/pay", verifyJWT, CashLiabilityController.payCashLiability);
router.delete("/:id/payments/:paymentId", verifyJWT, CashLiabilityController.reversePayment);
router.delete("/:id", verifyJWT, CashLiabilityController.deleteCashLiability);

export const CashLiabilityRoutes = router;