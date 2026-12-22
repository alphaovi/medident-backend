import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import validateRequest from "../../middlewares/validateRequest.js";
import { LiabilitySubgroupController } from "./liabilitySubgroup.controller.js";
import {
  createLiabilitySubgroupValidationSchema,
  updateLiabilitySubgroupValidationSchema,
} from "./liabilitySubgroup.validation.js";

const router = Router();

router.post(
  "/",
  verifyJWT,
  validateRequest(createLiabilitySubgroupValidationSchema),
  LiabilitySubgroupController.createLiabilitySubgroup
);
router.get("/", verifyJWT, LiabilitySubgroupController.getAllLiabilitySubgroups);
router.get(
  "/group/:groupId",
  verifyJWT,
  LiabilitySubgroupController.getSubgroupsByGroup
);
router.get(
  "/:id",
  verifyJWT,
  LiabilitySubgroupController.getSingleLiabilitySubgroup
);
router.patch(
  "/:id",
  verifyJWT,
  validateRequest(updateLiabilitySubgroupValidationSchema),
  LiabilitySubgroupController.updateLiabilitySubgroup
);
router.delete(
  "/:id",
  verifyJWT,
  LiabilitySubgroupController.deleteLiabilitySubgroup
);

export const LiabilitySubgroupRoutes = router;