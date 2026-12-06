import { Router } from "express";
import { EquityController } from "./equity.controller.js";
import auth from "../../middlewares/auth.js";
import { USER_ROLE } from "../user/user.constant.js";

const router = Router();

// ইক্যুইটি যোগ ও শেয়ারহোল্ডার লিস্ট (JWT Protected)
router.post(
  "/",
  auth(USER_ROLE.admin, USER_ROLE.superAdmin),
  EquityController.addShareholderEquity
);
router.get(
  "/",
  auth(USER_ROLE.admin, USER_ROLE.superAdmin, USER_ROLE.user),
  EquityController.getAllShareholders
);

// শেয়ার বিক্রি / হস্তান্তর এবং হিস্ট্রি (JWT Protected)
router.post(
  "/sell-share",
  auth(USER_ROLE.admin, USER_ROLE.superAdmin),
  EquityController.sellShare
);
router.get(
  "/transfers",
  auth(USER_ROLE.admin, USER_ROLE.superAdmin, USER_ROLE.user),
  EquityController.getAllShareTransfers
);

// শেয়ারহোল্ডার ইনফো আপডেট ও ডিলিট (JWT Protected)
router.patch(
  "/:id",
  auth(USER_ROLE.admin, USER_ROLE.superAdmin),
  EquityController.updateShareholderInfo
);
router.delete(
  "/:id",
  auth(USER_ROLE.admin, USER_ROLE.superAdmin),
  EquityController.deleteShareholderEquity
);

export const EquityRoutes = router;