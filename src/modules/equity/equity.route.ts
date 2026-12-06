import { Router } from "express";
import { EquityController } from "./equity.controller.js";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import validateRequest from "../../middlewares/validateRequest.js";
import { EquityValidation } from "./equity.validation.js";

const router = Router();

// ইক্যুইটি যোগ ও শেয়ারহোল্ডার লিস্ট (JWT Protected)
router.post(
  "/",
  verifyJWT,
  validateRequest(EquityValidation.addShareholderEquityValidationSchema),
  EquityController.addShareholderEquity
);
router.get("/", verifyJWT, EquityController.getAllShareholders);

// শেয়ার বিক্রি / হস্তান্তর এবং হিস্ট্রি (JWT Protected)
router.post(
  "/sell-share",
  verifyJWT,
  validateRequest(EquityValidation.sellShareValidationSchema),
  EquityController.sellShare
);
router.get("/transfers", verifyJWT, EquityController.getAllShareTransfers);

// শেয়ারহোল্ডার ইনফো আপডেট ও ডিলিট (JWT Protected)
router.patch(
  "/:id",
  verifyJWT,
  validateRequest(EquityValidation.updateShareholderInfoValidationSchema),
  EquityController.updateShareholderInfo
);
router.delete("/:id", verifyJWT, EquityController.deleteShareholderEquity);

export const EquityRoutes = router;