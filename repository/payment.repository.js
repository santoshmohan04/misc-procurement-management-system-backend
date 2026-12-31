import { Payment } from "../models/index.js";
import AppError from "../utils/appError.js";
import { managerPaymentFilter } from "../utils/paymentAccess.js";

export const savePayment = (data) =>
  Payment.create(data)
    .then((payment) => {
      return Promise.resolve(payment);
    })
    .catch((err) => {
      if (err.status) throw err;
      throw new AppError(`Internal Server Error: ${err}`, 500);
    });

export const getPayment = (filter = {}) =>
  Payment.find(filter)
    .then((payment) => {
      return Promise.resolve(payment);
    })
    .catch((err) => {
      if (err.status) throw err;
      throw new AppError(`Internal Server Error: ${err}`, 500);
    });

export const getPaymentById = (filter) =>
  Payment.findOne(filter)
    .then((payment) => {
      if (!payment) {
        throw new AppError("Payment Details not Found", 404);
      }
      return Promise.resolve(payment);
    })
    .catch((err) => {
      if (err.status) throw err;
      throw new AppError(`Internal Server Error: ${err}`, 500);
    });

export const getPaymentByManagerId = (managerID) =>
  Payment.find(managerPaymentFilter(managerID))
    .then((payment) => {
      if (!payment) {
        throw new AppError("Payment Details not Found", 404);
      }
      return Promise.resolve(payment);
    })
    .catch((err) => {
      if (err.status) throw err;
      throw new AppError(`Internal Server Error: ${err}`, 500);
    });

export const updatePayment = (filter, data) =>
  Payment.findOneAndUpdate(filter, { $set: data }, { new: true })
    .then((payment) => {
      if (!payment) {
        throw new AppError("Payment Details not Found", 404);
      }
      return Promise.resolve(payment);
    })
    .catch((err) => {
      if (err.status) throw err;
      throw new AppError(`Internal Server Error: ${err}`, 500);
    });

export const deletePayment = (filter) =>
  Payment.findOneAndDelete(filter)
    .then((payment) => {
      if (!payment) {
        throw new AppError("Payment Details not Found", 404);
      }
      return Promise.resolve(payment);
    })
    .catch((err) => {
      throw new AppError(`Internal Server Error: ${err}`, 500);
    });
