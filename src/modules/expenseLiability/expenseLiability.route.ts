// expenseLiability.route.ts
import { Router } from "express";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import { ExpenseLiabilityController } from "./expenseLiability.controller.js";

const router = Router();

router.post("/", verifyJWT, ExpenseLiabilityController.createExpenseLiability);
router.get("/", verifyJWT, ExpenseLiabilityController.getAllExpenseLiabilities);
router.post("/:id/pay", verifyJWT, ExpenseLiabilityController.payExpenseLiability);
router.delete("/:id/payments/:paymentId", verifyJWT, ExpenseLiabilityController.reversePayment);
router.delete("/:id", verifyJWT, ExpenseLiabilityController.deleteExpenseLiability);

export const ExpenseLiabilityRoutes = router;