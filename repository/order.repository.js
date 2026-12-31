import { Order } from "../models/index.js";
import AppError from "../utils/appError.js";
import { publicOrderPopulation } from "../utils/publicPopulation.js";

export const createOrder = (data) =>
  Order.create(data)
    .then((order) => {
      return Promise.resolve(order);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const getOrder = (orderId) =>
  Order.findById(orderId)
    .populate(publicOrderPopulation)
    .then((order) => {
      return Promise.resolve(order);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const getOrders = (scope = {}) =>
  Order.find(scope)
    .populate(publicOrderPopulation)
    .then((orders) => {
      return Promise.resolve(orders);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const updateOrder = (orderId, data) =>
  Order.findByIdAndUpdate(orderId, data, { new: true })
    .then((order) => {
      return Promise.resolve(order);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const deleteOrder = (orderId) =>
  Order.findByIdAndDelete(orderId)
    .then((order) => {
      return Promise.resolve(order);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });
