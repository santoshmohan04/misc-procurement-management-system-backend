import {
  createDeliveryAdvice,
  updateDeliveryAdvice,
  deleteDeliveryAdvice,
  getAllDeliveryAdvice,
  getDeliveryAdviceforManager,
  getDeliveryAdviceforSupplier,
  getNewOrder,
} from "../repository/index.js";
import AppError from "../utils/appError.js";
import {
  isReviewer,
  requireOwned,
  requireRole,
  safeFields,
  idOf,
} from "../utils/ownership.js";

export const saveDeliveryAdviceService = async (data, user) => {
  requireRole(user, ["ADMIN", "SITE_MANAGER", "SUPPLIER"]);
  const {
    orderID,
    deliveryItems,
    deliveredDate,
    quantity,
    description,
    supplierID,
    unitPrice,
    total,
    managerID,
  } = data;
  try {
    safeFields(data, [
      "orderID",
      "deliveryItems",
      "deliveredDate",
      "quantity",
      "description",
      "supplierID",
      "unitPrice",
      "total",
      "managerID",
    ]);
    const order = await getNewOrder(orderID);
    if (!order) throw new AppError("Order not found.", 404);
    if (user.role === "SUPPLIER") requireOwned(order, user, "supplier");
    if (user.role === "SITE_MANAGER") requireOwned(order, user, "manager");
    const owner = idOf(order.manager);
    const assignedSupplier = idOf(order.supplier);
    if (
      (managerID && idOf(managerID) !== owner) ||
      (supplierID && idOf(supplierID) !== assignedSupplier)
    )
      throw new AppError("Ownership does not match order.", 403);
    const deliveryAdvice = await createDeliveryAdvice({
      orderID,
      deliveryItems,
      deliveredDate,
      quantity,
      description,
      supplierID: assignedSupplier,
      unitPrice,
      total,
      managerID: owner,
    });
    return Promise.resolve(deliveryAdvice);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const updateDeliveryAdviceService = async (id, data, user) => {
  try {
    const safe = safeFields(data, [
      "deliveryItems",
      "deliveredDate",
      "quantity",
      "description",
      "unitPrice",
      "total",
    ]);
    const delivery = await updateDeliveryAdvice(id, safe, user);
    return Promise.resolve(delivery);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const deleteDeliveryAdviceService = async (id, user) => {
  try {
    const delivery = await deleteDeliveryAdvice(id, user);
    return Promise.resolve(delivery);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getAllDeliveryAdviceService = async (user) => {
  try {
    requireRole(user, [
      "ADMIN",
      "SITE_MANAGER",
      "SENIOR",
      "PROCUREMENT",
      "PROCUREMENTSTAFF",
      "SUPPLIER",
    ]);
    let scope = {};
    if (!isReviewer(user)) {
      scope =
        user.role === "SITE_MANAGER"
          ? { managerID: String(user._id) }
          : { supplierID: String(user.supplier || "") };
    }
    const delivery = await getAllDeliveryAdvice(scope);
    return Promise.resolve(delivery);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getDeliveryAdviceForSupplierService = async (id) => {
  try {
    const delivery = await getDeliveryAdviceforSupplier(id);
    return Promise.resolve(delivery);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getDeliveryAdviceForManagerService = async (id) => {
  try {
    const delivery = await getDeliveryAdviceforManager(id);
    return Promise.resolve(delivery);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};
