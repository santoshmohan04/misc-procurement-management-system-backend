import { DeliveryAdvice } from "../models/index.js";
import AppError from "../utils/appError.js";
import { isReviewer } from "../utils/ownership.js";

const filter = (id, user) => {
  if (isReviewer(user)) return { _id: id };
  if (user?.role === "SITE_MANAGER")
    return { _id: id, managerID: String(user._id) };
  if (user?.role === "SUPPLIER" && user.supplier)
    return { _id: id, supplierID: String(user.supplier) };
  throw new AppError("Forbidden", 403);
};

export const createDeliveryAdvice = (data) =>
  DeliveryAdvice.create(data)
    .then((delivery) => {
      return Promise.resolve(delivery);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const getAllDeliveryAdvice = (scope = {}) =>
  DeliveryAdvice.find(scope)
    .then((delivery) => {
      return Promise.resolve(delivery);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const getDeliveryAdviceforManager = (id) =>
  DeliveryAdvice.find({ managerID: id })
    .then((delivery) => {
      return Promise.resolve(delivery);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const getDeliveryAdviceforSupplier = (id) =>
  DeliveryAdvice.find({ supplierID: id })
    .then((delivery) => {
      return Promise.resolve(delivery);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const updateDeliveryAdvice = (deliveryId, data, user) =>
  DeliveryAdvice.findOneAndUpdate(
    filter(deliveryId, user),
    { $set: data },
    { new: true },
  )
    .then((delivery) => {
      if (!delivery) throw new AppError("Delivery advice not found.", 404);
      return Promise.resolve(delivery);
    })
    .catch((err) => {
      if (err.status) throw err;
      throw new AppError("Internal server error.", 500);
    });

export const deleteDeliveryAdvice = (deliveryId, user) =>
  DeliveryAdvice.findOneAndDelete(filter(deliveryId, user))
    .then((delivery) => {
      if (!delivery) throw new AppError("Delivery advice not found.", 404);
      return Promise.resolve(delivery);
    })
    .catch((err) => {
      if (err.status) throw err;
      throw new AppError("Internal server error.", 500);
    });
