import { Router } from "express";
import auth from "../../middlewares/auth.js"; // আপনার প্রজেক্টের auth মিডলওয়্যারের সঠিক পাথ
import { LiabilitySourceController } from "./liabilitySource.controller.js";
import { LiabilitySourceValidation } from "./liabilitySource.validation.js";

const router = Router();

router.post(
  "/",
  auth(),
  LiabilitySourceValidation.validateCreateSource,
  LiabilitySourceController.createSource
);

router.get(
  "/",
  auth(),
  LiabilitySourceController.getAllSources
);

router.patch(
  "/:id",
  auth(),
  LiabilitySourceValidation.validateUpdateSource,
  LiabilitySourceController.updateSource
);

router.delete(
  "/:id",
  auth(),
  LiabilitySourceController.deleteSource
);

export const LiabilitySourceRoutes = router;