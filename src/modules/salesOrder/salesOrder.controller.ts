import { Request, Response, NextFunction } from "express";
import { SalesOrderServices } from "./salesOrder.service.js";
import { AuthRequest } from "../../middlewares/auth.middleware.js";

const createSalesOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await SalesOrderServices.createSalesOrderIntoDB(req.body);

    return res.status(201).json({
      success: true,
      message: "Sale order created successfully",
      data: result,
    });
  } catch (error) {
    console.error("❌ [CONTROLLER ERROR]:", error);
    next(error);
  }
};

const getAllSalesOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await SalesOrderServices.getAllSalesOrdersFromDB();
    return res.status(200).json({
      success: true,
      message: "Sales orders fetched successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getSingleSalesOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const result = await SalesOrderServices.getSingleSalesOrderFromDB(id);
    return res.status(200).json({
      success: true,
      message: "Sales order fetched successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const updateSalesOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const result = await SalesOrderServices.updateSalesOrderIntoDB(id, req.body);
    return res.status(200).json({
      success: true,
      message: "Sales order updated successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const addPaymentToSalesOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const result = await SalesOrderServices.addPaymentToSalesOrderInDB(id, req.body);
    return res.status(200).json({
      success: true,
      message: "Payment added to sales order successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const addCustomerRequestedDiscount = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user?.userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const id = String(req.params.id);
    const amount = Number(req.body.amount);
    const result = await SalesOrderServices.addCustomerRequestedDiscountToSalesOrderInDB(
      id,
      amount,
      req.user.userId
    );

    return res.status(200).json({
      success: true,
      message: "Discount added and due amount updated successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const updateOrderStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const { status } = req.body;
    const result = await SalesOrderServices.updateOrderStatusInDB(id, status);
    return res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const deleteSalesOrder = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id);
    const result = await SalesOrderServices.deleteSalesOrderFromDB(id);
    return res.status(200).json({
      success: true,
      message: "Sales order deleted successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getCustomerStatement = async (req: Request, res: Response) => {
  try {
    const customerId = String(req.params.customerId);
    const fromDate = req.query.fromDate ? String(req.query.fromDate) : undefined;
    const toDate = req.query.toDate ? String(req.query.toDate) : undefined;
    const paymentStatus = req.query.paymentStatus
      ? String(req.query.paymentStatus)
      : undefined;

    const result = await SalesOrderServices.getCustomerStatementFromDB({
      customerId,
      fromDate,
      toDate,
      paymentStatus,
    });

    res.status(200).json({
      success: true,
      message: "Customer statement fetched successfully",
      data: result,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Something went wrong",
    });
  }
};

export const SalesOrderControllers = {
  createSalesOrder,
  getAllSalesOrders,
  getSingleSalesOrder,
  updateSalesOrder,
  addPaymentToSalesOrder,
  addCustomerRequestedDiscount,
  updateOrderStatus,
  deleteSalesOrder,
  getCustomerStatement,
};