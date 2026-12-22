import express from "express";
import { EmployeeControllers } from "./employee.controller.js";
import validateRequest from "../../middlewares/validateRequest.js";
import {
  createEmployeeValidationSchema,
  updateEmployeeValidationSchema,
  addAdvanceLoanValidationSchema,
  payAdvanceLoanValidationSchema,
} from "./employee.validator.js";

const router = express.Router();

router.post(
  "/create-employee",
  validateRequest(createEmployeeValidationSchema),
  EmployeeControllers.createEmployee,
);

router.get("/", EmployeeControllers.getAllEmployees);

router.get("/:id", EmployeeControllers.getSingleEmployee);

router.patch(
  "/:id",
  validateRequest(updateEmployeeValidationSchema),
  EmployeeControllers.updateEmployee,
);

router.delete("/:id", EmployeeControllers.deleteSingleEmployee);

// Advance / Loan Routes
router.post(
  "/:id/advance-loan",
  validateRequest(addAdvanceLoanValidationSchema),
  EmployeeControllers.addAdvanceLoan,
);

router.post(
  "/:id/advance-loan/:loanId/pay",
  validateRequest(payAdvanceLoanValidationSchema),
  EmployeeControllers.payAdvanceLoan,
);

export const employeeRoutes = router;
