import { Router } from "express";
import { EquityController } from "./equity.controller.js";
import validateRequest from "../../middlewares/validateRequest.js";
import { EquityValidation } from "./equity.validation.js";

const router = Router();

// ইক্যুইটি যোগ ও শেয়ারহোল্ডার লিস্ট (১০০% মালিকানা সহ)
router.post(
  "/",
  validateRequest(EquityValidation.addShareholderEquityValidationSchema),
  EquityController.addShareholderEquity
);
router.get("/", EquityController.getAllShareholders);

// শেয়ার বিক্রি / হস্তান্তর এবং হিস্ট্রি
router.post(
  "/sell-share",
  validateRequest(EquityValidation.sellShareValidationSchema),
  EquityController.sellShare
);
router.get("/transfers", EquityController.getAllShareTransfers);

// শেয়ারহোল্ডার ইনফো আপডেট ও ডিলিট
router.patch(
  "/:id",
  validateRequest(EquityValidation.updateShareholderInfoValidationSchema),
  EquityController.updateShareholderInfo
);
router.delete("/:id", EquityController.deleteShareholderEquity);

export const EquityRoutes = router;