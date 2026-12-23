import express from "express";
import { LoanController } from "./loan.controller.js";
import validateRequest from "../../middlewares/validateRequest.js";
import { LoanValidation } from "./loan.validation.js";

const router = express.Router();

router.post(
  "/create-loan",
  validateRequest(LoanValidation.createLoanZodSchema),
  LoanController.createLoan
);

router.get("/", LoanController.getAllLoans);
router.get("/:id", LoanController.getSingleLoan);

router.patch(
  "/:id",
  validateRequest(LoanValidation.updateLoanZodSchema),
  LoanController.updateLoan
);

router.post(
  "/:id/payment",
  validateRequest(LoanValidation.addLoanPaymentZodSchema),
  LoanController.addLoanPayment
);

router.delete("/:id", LoanController.deleteLoan);

export const LoanRoutes = router;