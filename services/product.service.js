import {
  createProduct,
  getProductforSupplier,
  updateProduct,
  getAllProducts,
  deleteProduct,
} from "../repository/index.js";
import AppError from "../utils/appError.js";
import { requireRole, safeFields } from "../utils/ownership.js";

export const saveProductService = async (data, user) => {
  requireRole(user, ["ADMIN", "SUPPLIER"]);
  const supplierID = user.role === "ADMIN" ? data.supplierID : user.supplier;
  if (!supplierID) throw new AppError("Supplier is required.", 400);
  const {
    itemName,
    title,
    itemBrand,
    image,
    availableQty,
    description,
    measuringUnit,
    price,
    inStock,
  } = data;
  try {
    safeFields(data, [
      "itemName",
      "title",
      "itemBrand",
      "image",
      "availableQty",
      "description",
      "measuringUnit",
      "price",
      "inStock",
      "supplierID",
    ]);
    if (
      user.role === "SUPPLIER" &&
      data.supplierID &&
      data.supplierID !== String(supplierID)
    )
      throw new AppError("Forbidden", 403);
    const product = await createProduct({
      itemName,
      title,
      itemBrand,
      image,
      availableQty,
      description,
      measuringUnit,
      price,
      inStock,
      supplierID,
    });
    return Promise.resolve(product);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const updateProductService = async (id, data, user) => {
  try {
    requireRole(user, ["ADMIN", "SUPPLIER"]);
    const safe = safeFields(data, [
      "itemName",
      "title",
      "itemBrand",
      "image",
      "availableQty",
      "description",
      "measuringUnit",
      "price",
      "inStock",
    ]);
    const product = await updateProduct(id, safe, user);
    return Promise.resolve(product);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const deleteProductService = async (id, user) => {
  try {
    requireRole(user, ["ADMIN", "SUPPLIER"]);
    const product = await deleteProduct(id, user);
    return Promise.resolve(product);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getAllProductService = async (user) => {
  try {
    requireRole(user, [
      "ADMIN",
      "SITE_MANAGER",
      "SENIOR",
      "PROCUREMENT",
      "PROCUREMENTSTAFF",
      "SUPPLIER",
    ]);
    const products = await getAllProducts(
      user.role === "SUPPLIER"
        ? { supplierID: String(user.supplier || "") }
        : {},
    );
    return Promise.resolve(products);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};

export const getProductForSupplierService = async (id) => {
  try {
    const products = await getProductforSupplier(id);
    return Promise.resolve(products);
  } catch (err) {
    throw new AppError(err.message, err.status);
  }
};
