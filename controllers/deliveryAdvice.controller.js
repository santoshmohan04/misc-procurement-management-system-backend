import {
  saveDeliveryAdviceService,
  updateDeliveryAdviceService,
  deleteDeliveryAdviceService,
  getAllDeliveryAdviceService,
  getDeliveryAdviceForSupplierService,
  getDeliveryAdviceForManagerService,
} from "../services/index.js";
import Success from "../utils/success.js";

export const saveDeliveryAdviceController = async (req, res) => {
  try {
    const delivery = await saveDeliveryAdviceService(req.body, req.user);
    res.json(Success(delivery, " Successfully Delivery Advice Added."));
  } catch (err) {
    res.status(err.status).json(err.message);
  }
};

export const updateDeliveryAdviceController = async (req, res) => {
  try {
    const delivery = await updateDeliveryAdviceService(
      req.params.id,
      req.body,
      req.user,
    );
    res.json(Success(delivery, "Successfully Delivery Updated."));
  } catch (err) {
    res.status(err.status).json(err.message);
  }
};

export const deleteDeliveryAdviceController = async (req, res) => {
  try {
    const delivery = await deleteDeliveryAdviceService(req.params.id, req.user);
    res.json(Success(delivery, "Successfully delivery Deleted."));
  } catch (err) {
    res.status(err.status).json(err.message);
  }
};

export const getAllDeliveryAdviceController = async (req, res) => {
  try {
    const delivery = await getAllDeliveryAdviceService(req.user);
    res.json(Success(delivery, "Successfully deliveries fetched."));
  } catch (err) {
    res.status(err.status).json(err.message);
  }
};

export const getDeliveryAdviceforSupplierController = async (req, res) => {
  try {
    const supplierID = req.user.role === "SUPPLIER" ? req.user.supplier : null;
    if (!supplierID) return res.status(403).json("Forbidden");
    const delivery = await getDeliveryAdviceForSupplierService(supplierID);
    return res.json(Success(delivery, "Successfully deliveries fetched."));
  } catch (err) {
    return res.status(err.status).json(err.message);
  }
};

export const getDeliveryAdviceforManagerController = async (req, res) => {
  try {
    const managerID = req.user.role === "SITE_MANAGER" ? req.user._id : null;
    if (!managerID) return res.status(403).json("Forbidden");
    const delivery = await getDeliveryAdviceForManagerService(managerID);
    return res.json(Success(delivery, "Successfully deliveries fetched."));
  } catch (err) {
    return res.status(err.status).json(err.message);
  }
};
