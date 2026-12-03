import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import validateRequest from "../../middlewares/validateRequest.js";
import { LiabilityListController } from "./liabilityList.controller.js";
import {
  getDueLiabilitiesQueryValidationSchema,
  getLiabilityLedgerValidationSchema,
  getLiabilityListQueryValidationSchema,
  getSourceWiseReportQueryValidationSchema,
} from "./liabilityList.validation.js";

const router = Router();

router.get(
  "/",
  verifyJWT,
  validateRequest(getLiabilityListQueryValidationSchema),
  LiabilityListController.getLiabilityListWithSummary
);

router.get(
  "/due-for-payment",
  verifyJWT,
  validateRequest(getDueLiabilitiesQueryValidationSchema),
  LiabilityListController.getDueLiabilitiesForPayment
);

router.get(
  "/source-report",
  verifyJWT,
  validateRequest(getSourceWiseReportQueryValidationSchema),
  LiabilityListController.getSourceWiseLiabilityReport
);

router.get(
  "/:id/ledger",
  verifyJWT,
  validateRequest(getLiabilityLedgerValidationSchema),
  LiabilityListController.getSingleLiabilityLedger
);

export const LiabilityListRoutes = router;