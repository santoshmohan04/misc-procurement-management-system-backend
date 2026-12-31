import express from "express";
import {
  saveOrderNewController,
  updateNewOrderController,
  deleteNewOrderController,
  getOrdersNewController,
  getOrdersNewManagerController,
  getOrdersNewSupplierController,
  getSingleOrderController,
  bulkUpdateOrdersController,
} from "../controllers/index.js";
import { authenticate, authorizeRoles } from "../middleware/auth.middleware.js";

const orderNewRouter = express.Router();

orderNewRouter.post(
  "/",
  authenticate,
  authorizeRoles("SITE_MANAGER"),
  saveOrderNewController,
);
orderNewRouter.post(
  "/bulk-update",
  authenticate,
  authorizeRoles(
    "ADMIN",
    "SITE_MANAGER",
    "SENIOR",
    "PROCUREMENT",
    "PROCUREMENTSTAFF",
  ),
  bulkUpdateOrdersController,
);
orderNewRouter.put(
  "/:id",
  authenticate,
  authorizeRoles(
    "ADMIN",
    "SITE_MANAGER",
    "SENIOR",
    "PROCUREMENT",
    "PROCUREMENTSTAFF",
    "SUPPLIER",
  ),
  updateNewOrderController,
);
orderNewRouter.delete(
  "/:id",
  authenticate,
  authorizeRoles("ADMIN", "SITE_MANAGER"),
  deleteNewOrderController,
);
orderNewRouter.get("/single/:id", authenticate, getSingleOrderController);
orderNewRouter.get(
  "/",
  authenticate,
  authorizeRoles(
    "ADMIN",
    "SITE_MANAGER",
    "SENIOR",
    "PROCUREMENT",
    "PROCUREMENTSTAFF",
  ),
  getOrdersNewController,
);
orderNewRouter.get("/manager", authenticate, getOrdersNewManagerController);
orderNewRouter.get("/supplier", authenticate, getOrdersNewSupplierController);

export default orderNewRouter;
