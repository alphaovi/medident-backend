import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import validateRequest from "../../middlewares/validateRequest.js";
import { PaidLiabilityController } from "./paidLiability.controller.js";
import {
  createPaidLiabilityValidationSchema,
  updatePaidLiabilityValidationSchema,
} from "./paidLiability.validation.js";

const router = Router();

router.post(
  "/",
  verifyJWT,
  validateRequest(createPaidLiabilityValidationSchema),
  PaidLiabilityController.createPaidLiability
);
router.get("/", verifyJWT, PaidLiabilityController.getAllPaidLiabilities);
router.get("/:id", verifyJWT, PaidLiabilityController.getSinglePaidLiability);
router.patch(
  "/:id",
  verifyJWT,
  validateRequest(updatePaidLiabilityValidationSchema),
  PaidLiabilityController.updatePaidLiability
);
router.delete("/:id", verifyJWT, PaidLiabilityController.deletePaidLiability);

export const PaidLiabilityRoutes = router;