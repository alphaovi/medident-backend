import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import validateRequest from "../../middlewares/validateRequest.js";
import { AddLiabilityController } from "./addLiability.controller.js";
import {
  addInterestToLiabilityValidationSchema,
  createAddLiabilityValidationSchema,
  updateAddLiabilityValidationSchema,
} from "./addLiability.validation.js";

const router = Router();

router.get(
  "/user-banks/:userId",
  verifyJWT,
  AddLiabilityController.getUserBankAccounts
);

router.post(
  "/",
  verifyJWT,
  validateRequest(createAddLiabilityValidationSchema),
  AddLiabilityController.createAddLiability
);

router.post(
  "/:id/add-interest",
  verifyJWT,
  validateRequest(addInterestToLiabilityValidationSchema),
  AddLiabilityController.addInterestToLiability
);

router.get("/", verifyJWT, AddLiabilityController.getAllAddLiabilities);
router.get("/:id", verifyJWT, AddLiabilityController.getSingleAddLiability);
router.patch(
  "/:id",
  verifyJWT,
  validateRequest(updateAddLiabilityValidationSchema),
  AddLiabilityController.updateAddLiability
);
router.delete("/:id", verifyJWT, AddLiabilityController.deleteAddLiability);

export const AddLiabilityRoutes = router;