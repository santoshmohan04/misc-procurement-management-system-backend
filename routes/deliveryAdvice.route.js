import express from "express";
import {
  saveDeliveryAdviceController,
  updateDeliveryAdviceController,
  deleteDeliveryAdviceController,
  getAllDeliveryAdviceController,
  getDeliveryAdviceforManagerController,
  getDeliveryAdviceforSupplierController,
} from "../controllers/index.js";
import { authenticate, authorizeRoles } from "../middleware/auth.middleware.js";

const deliveryAdviceRouter = express.Router();

deliveryAdviceRouter.post("/", authenticate, saveDeliveryAdviceController);
deliveryAdviceRouter.put(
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
  updateDeliveryAdviceController,
);
deliveryAdviceRouter.delete(
  "/:id",
  authenticate,
  authorizeRoles("ADMIN", "SITE_MANAGER", "SUPPLIER"),
  deleteDeliveryAdviceController,
);
deliveryAdviceRouter.get(
  "/",
  authenticate,
  authorizeRoles(
    "ADMIN",
    "SITE_MANAGER",
    "SENIOR",
    "PROCUREMENT",
    "PROCUREMENTSTAFF",
    "SUPPLIER",
  ),
  getAllDeliveryAdviceController,
);
deliveryAdviceRouter.get(
  "/manager",
  authenticate,
  getDeliveryAdviceforManagerController,
);
deliveryAdviceRouter.get(
  "/supplier",
  authenticate,
  getDeliveryAdviceforSupplierController,
);

export default deliveryAdviceRouter;
