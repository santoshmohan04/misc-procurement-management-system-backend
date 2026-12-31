import {
  savePayment,
  getPayment,
  getPaymentById,
  updatePayment,
  deletePayment,
  getPaymentByManagerId,
} from "../repository/index.js";
import AppError from "../utils/appError.js";
import { paymentFilter } from "../utils/paymentAccess.js";
import { safeFields } from "../utils/ownership.js";

const scopedFilter = (user, id) => {
  const filter = paymentFilter(user, id);
  if (!filter) throw new AppError("Forbidden", 403);
  return filter;
};

export const savePaymentService = async (data, managerID) => {
  const { paymentName, paymentType, paymentAmount, paymentStatus } = data;
  try {
    const payment = await savePayment({
      paymentName,
      paymentType,
      paymentAmount,
      paymentStatus,
      managerID,
    });
    return Promise.resolve(payment);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getPaymentService = async (user) => {
  try {
    const payment = await getPayment(scopedFilter(user));
    return Promise.resolve(payment);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getPaymentByIdService = async (id, user) => {
  try {
    const payment = await getPaymentById(scopedFilter(user, id));
    return Promise.resolve(payment);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getPaymentByManagerIdService = async (id) => {
  try {
    const payment = await getPaymentByManagerId(id);
    return Promise.resolve(payment);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const updatePaymentService = async (id, data, user) => {
  try {
    const filter = scopedFilter(user, id);
    const safeData = safeFields(data, [
      "paymentName",
      "paymentType",
      "paymentAmount",
      "paymentStatus",
    ]);
    const payment = await updatePayment(filter, safeData);
    return Promise.resolve(payment);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const deletePaymentService = async (id, user) => {
  try {
    const payment = await deletePayment(scopedFilter(user, id));
    return Promise.resolve(payment);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};
