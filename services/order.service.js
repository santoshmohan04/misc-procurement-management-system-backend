import {
  createOrder,
  getOrder,
  getOrders,
  updateOrder,
  deleteOrder,
} from "../repository/index.js";
import AppError from "../utils/appError.js";
import { validateOrder } from "../utils/orderContract.js";
import {
  isReviewer,
  orderAccess,
  orderFields,
  requireRole,
  canMutateOrder,
} from "../utils/ownership.js";

export const createOrderSrv = async (data, user) => {
  try {
    let order = data;
    if (user.role === "SITE_MANAGER")
      order = { ...(await validateOrder(order)), manager: user._id };
    else throw new AppError("You not allowed to proceed.", 403);
    return await createOrder(order);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getOrderSrv = async (orderId, user) => {
  try {
    return orderAccess(await getOrder(orderId), user);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getOrdersSrv = async (user) => {
  try {
    requireRole(user, [
      "ADMIN",
      "SITE_MANAGER",
      "SENIOR",
      "PROCUREMENT",
      "PROCUREMENTSTAFF",
      "SUPPLIER",
    ]);
    if (isReviewer(user)) return await getOrders();
    return await getOrders(
      user.role === "SITE_MANAGER"
        ? { manager: user._id }
        : { supplier: user.supplier },
    );
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const updateOrderSrv = async (orderId, data, user) => {
  try {
    canMutateOrder(await getOrder(orderId), user);
    return await updateOrder(orderId, orderFields(user, data));
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const deleteOrderSrv = async (orderId, user) => {
  try {
    requireRole(user, ["ADMIN", "SITE_MANAGER"]);
    const order = orderAccess(await getOrder(orderId), user);
    if (
      user.role !== "ADMIN" &&
      String(order.manager?._id || order.manager) !== String(user._id)
    )
      throw new AppError("Forbidden", 403);
    return await deleteOrder(orderId);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};
