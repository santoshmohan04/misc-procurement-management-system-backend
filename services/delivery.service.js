import {
  createNewOrder,
  getNewOrdersForManager,
  getNewOrdersForSupplier,
  getNewOrders,
  updateOrderNew,
  deleteOrderNew,
  getNewOrder,
  bulkUpdateOrders,
} from "../repository/index.js";
import AppError from "../utils/appError.js";
import { mergeDeliveryItems, validateOrder } from "../utils/orderContract.js";
import {
  orderAccess,
  orderFields,
  requireRole,
  safeFields,
  canMutateOrder,
} from "../utils/ownership.js";

export const saveOrderNewService = async (data, managerID) => {
  try {
    const {
      orderType,
      items,
      description,
      supplier,
      requiredDate,
      deliveryAddress,
      customerName,
      totalAmount,
    } = await validateOrder(data);
    const order = await createNewOrder({
      manager: managerID,
      orderType,
      items,
      description,
      supplier,
      requiredDate,
      deliveryAddress,
      customerName,
      totalAmount,
    });
    return Promise.resolve(order);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const updateOrderNewService = async (id, data, user) => {
  try {
    const current = canMutateOrder(await getNewOrder(id), user);
    if (
      data.requiredDate &&
      !Number.isFinite(new Date(data.requiredDate).getTime())
    )
      throw new AppError("Invalid required date.", 400);
    if (
      user.role === "SITE_MANAGER" &&
      current.manager &&
      String(current.manager._id || current.manager) !== String(user._id)
    )
      throw new AppError("Forbidden", 403);
    const safe = orderFields(user, data);
    if (
      user.role === "SITE_MANAGER" &&
      safe.supplier &&
      safe.supplier !== String(current.supplier?._id || current.supplier)
    )
      throw new AppError("Supplier cannot be reassigned.", 403);
    if (user.role === "SITE_MANAGER" && safe.items) {
      const validated = await validateOrder({
        ...(current.toObject?.() || current),
        ...safe,
        supplier: current.supplier?._id || current.supplier,
        customerName: safe.customerName || current.customerName,
      });
      safe.items = validated.items;
      safe.totalAmount = validated.totalAmount;
    }
    if (user.role === "SUPPLIER" && safe.items)
      safe.items = mergeDeliveryItems(current, safe.items);
    const order = await updateOrderNew(id, safe);
    return Promise.resolve(order);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const deleteOrderNewService = async (id, user) => {
  try {
    requireRole(user, ["ADMIN", "SITE_MANAGER"]);
    const current = canMutateOrder(await getNewOrder(id), user);
    if (
      user.role !== "ADMIN" &&
      String(current.manager?._id || current.manager) !== String(user._id)
    )
      throw new AppError("Forbidden", 403);
    const order = await deleteOrderNew(id);
    return Promise.resolve(order);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getNewOrdersService = async ({
  page,
  limit,
  search,
  user,
} = {}) => {
  try {
    requireRole(user, [
      "ADMIN",
      "SITE_MANAGER",
      "SENIOR",
      "PROCUREMENT",
      "PROCUREMENTSTAFF",
    ]);
    const scope = user.role === "SITE_MANAGER" ? { manager: user._id } : {};
    const result = await getNewOrders({ page, limit, search, scope });
    return Promise.resolve(result);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getNewOrderForManagerService = async (id, user) => {
  try {
    requireRole(user, ["SITE_MANAGER"]);
    const orders = await getNewOrdersForManager(id);
    return Promise.resolve(orders);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getNewOrderForSupplierService = async (id, user) => {
  try {
    requireRole(user, ["SUPPLIER"]);
    if (!id) throw new AppError("Supplier is not assigned.", 403);
    const orders = await getNewOrdersForSupplier(id);
    return Promise.resolve(orders);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getSingleOrderService = async (id, user) => {
  try {
    const order = orderAccess(await getNewOrder(id), user);
    return Promise.resolve(order);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const bulkUpdateOrdersService = async (ids, update, user) => {
  try {
    requireRole(user, [
      "SITE_MANAGER",
      "SENIOR",
      "PROCUREMENT",
      "PROCUREMENTSTAFF",
      "ADMIN",
    ]);
    const safe = safeFields(update, [
      "approval",
      "status",
      "rejectionNote",
      "requiredDate",
      "deliveryAddress",
      "deliveredDate",
      "isReceiptPrinted",
    ]);
    if (user.role === "SITE_MANAGER") {
      if (safe.approval || safe.rejectionNote)
        throw new AppError("Forbidden", 403);
    }
    const records = await Promise.all(ids.map((id) => getNewOrder(id)));
    records.forEach((record) => orderAccess(record, user));
    if (
      user.role === "SITE_MANAGER" &&
      records.some(
        (record) =>
          String(record.manager?._id || record.manager) !== String(user._id),
      )
    )
      throw new AppError("Forbidden", 403);
    const result = await bulkUpdateOrders(ids, safe);
    return Promise.resolve(result);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};
