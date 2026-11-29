import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import { LiabilitySourceController } from "./liabilitySource.controller.js";
import { LiabilitySourceValidation } from "./liabilitySource.validation.js";

const router = Router();

router.post(
  "/",
  verifyJWT,
  LiabilitySourceValidation.validateCreateSource,
  LiabilitySourceController.createSource
);

router.get(
  "/",
  verifyJWT,
  LiabilitySourceController.getAllSources
);

router.patch(
  "/:id",
  verifyJWT,
  LiabilitySourceValidation.validateUpdateSource,
  LiabilitySourceController.updateSource
);

router.delete(
  "/:id",
  verifyJWT,
  LiabilitySourceController.deleteSource
);

export const LiabilitySourceRoutes = router;