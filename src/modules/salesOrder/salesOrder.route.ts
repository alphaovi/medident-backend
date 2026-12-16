import express from "express";
import { SalesOrderControllers } from "./salesOrder.controller.js";
import { verifyJWT } from "../../middlewares/auth.middleware.js";
import validateRequest from "../../middlewares/validateRequest.js";
import { addCustomerRequestedDiscountValidationSchema } from "./salesOrder.validation.js";

const router = express.Router();

router.post("/create-sale-order", SalesOrderControllers.createSalesOrder);
router.get("/", SalesOrderControllers.getAllSalesOrders);
router.get("/:id", SalesOrderControllers.getSingleSalesOrder);
router.patch("/:id", SalesOrderControllers.updateSalesOrder);
router.patch("/:id/payment", SalesOrderControllers.addPaymentToSalesOrder);
router.patch(
  "/:id/discount",
  verifyJWT,
  validateRequest(addCustomerRequestedDiscountValidationSchema),
  SalesOrderControllers.addCustomerRequestedDiscount
);
router.patch("/:id/status", SalesOrderControllers.updateOrderStatus);
router.delete("/:id", SalesOrderControllers.deleteSalesOrder);

router.get("/statement/:customerId", SalesOrderControllers.getCustomerStatement);

export const SalesOrderRoutes = router;