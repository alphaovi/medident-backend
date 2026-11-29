import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import validateRequest from "../../middlewares/validateRequest.js";
import { RecurringLiabilityController } from "./recurringLiability.controller.js";
import {
  createRecurringLiabilityValidationSchema,
  updateRecurringLiabilityValidationSchema,
} from "./recurringLiability.validation.js";

const router = Router();

router.post(
  "/",
  verifyJWT,
  validateRequest(createRecurringLiabilityValidationSchema),
  RecurringLiabilityController.createRecurringLiability
);
router.post(
  "/generate-now",
  verifyJWT,
  RecurringLiabilityController.generateMonthlyBillsNow
);
router.get("/", verifyJWT, RecurringLiabilityController.getAllRecurringLiabilities);
router.get(
  "/:id",
  verifyJWT,
  RecurringLiabilityController.getSingleRecurringLiability
);
router.patch(
  "/:id",
  verifyJWT,
  validateRequest(updateRecurringLiabilityValidationSchema),
  RecurringLiabilityController.updateRecurringLiability
);
router.delete(
  "/:id",
  verifyJWT,
  RecurringLiabilityController.deleteRecurringLiability
);

export const RecurringLiabilityRoutes = router;