import { Product } from "../models/index.js";
import AppError from "../utils/appError.js";

const filter = (id, user) => {
  if (user?.role === "ADMIN") return { _id: id };
  if (user?.role === "SUPPLIER" && user.supplier)
    return { _id: id, supplierID: String(user.supplier) };
  throw new AppError("Forbidden", 403);
};

export const createProduct = (data) =>
  Product.create(data)
    .then((product) => {
      return Promise.resolve(product);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const getAllProducts = (scope = {}) =>
  Product.find(scope)
    .then((product) => {
      return Promise.resolve(product);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const getProductforSupplier = (id) =>
  Product.find({ supplierID: id })
    .then((product) => {
      return Promise.resolve(product);
    })
    .catch(() => {
      throw new AppError("Internal server error.", 500);
    });

export const updateProduct = (productId, data, user) =>
  Product.findOneAndUpdate(
    filter(productId, user),
    { $set: data },
    { new: true },
  )
    .then((product) => {
      if (!product) throw new AppError("Product not found.", 404);
      return Promise.resolve(product);
    })
    .catch((err) => {
      if (err.status) throw err;
      throw new AppError("Internal server error.", 500);
    });

export const deleteProduct = (productId, user) =>
  Product.findOneAndDelete(filter(productId, user))
    .then((product) => {
      if (!product) throw new AppError("Product not found.", 404);
      return Promise.resolve(product);
    })
    .catch((err) => {
      if (err.status) throw err;
      throw new AppError("Internal server error.", 500);
    });
