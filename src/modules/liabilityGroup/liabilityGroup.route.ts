import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import validateRequest from "../../middlewares/validateRequest.js";
import { LiabilityGroupController } from "./liabilityGroup.controller.js";
import {
  createLiabilityGroupValidationSchema,
  updateLiabilityGroupValidationSchema,
} from "./liabilityGroup.validation.js";

const router = Router();

router.post(
  "/",
  verifyJWT,
  validateRequest(createLiabilityGroupValidationSchema),
  LiabilityGroupController.createLiabilityGroup
);
router.get("/", verifyJWT, LiabilityGroupController.getAllLiabilityGroups);
router.get("/:id", verifyJWT, LiabilityGroupController.getSingleLiabilityGroup);
router.patch(
  "/:id",
  verifyJWT,
  validateRequest(updateLiabilityGroupValidationSchema),
  LiabilityGroupController.updateLiabilityGroup
);
router.delete("/:id", verifyJWT, LiabilityGroupController.deleteLiabilityGroup);

export const LiabilityGroupRoutes = router;