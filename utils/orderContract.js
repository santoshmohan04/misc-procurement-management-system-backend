import { Product, Supplier } from "../models/index.js";
import AppError from "./appError.js";
import { idOf } from "./ownership.js";

const objectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

export const validateOrder = async (data) => {
  const supplier = data.supplier || data.supplierID;
  if (!objectId(supplier))
    throw new AppError("A valid supplier ID is required.", 400);
  if (!(await Supplier.findById(supplier)))
    throw new AppError("Supplier not found.", 404);
  if (!String(data.customerName || "").trim())
    throw new AppError("Customer name is required.", 400);
  if (
    !data.requiredDate ||
    !Number.isFinite(new Date(data.requiredDate).getTime())
  )
    throw new AppError("A valid required date is required.", 400);
  if (!Array.isArray(data.items) || !data.items.length)
    throw new AppError("At least one item is required.", 400);
  const items = await Promise.all(
    data.items.map(async (item) => {
      if (!item || !objectId(item.productId))
        throw new AppError(
          "A valid product ID is required for every item.",
          400,
        );
      if (!String(item.name || "").trim())
        throw new AppError("Item name is required.", 400);
      const qty = item.qty ?? item.quantity;
      if (!Number.isInteger(Number(qty)) || Number(qty) <= 0)
        throw new AppError("Quantity must be a positive whole number.", 400);
      if (
        item.price === "" ||
        item.price == null ||
        !Number.isFinite(Number(item.price)) ||
        Number(item.price) < 0
      )
        throw new AppError("Price must be zero or greater.", 400);
      const product = await Product.findById(item.productId);
      if (!product) throw new AppError("Product not found.", 404);
      if (idOf(product.supplierID) !== idOf(supplier))
        throw new AppError(
          "Product does not belong to the selected supplier.",
          403,
        );
      return {
        productId: item.productId,
        name: String(item.name).trim(),
        qty: Number(qty),
        price: Number(item.price),
      };
    }),
  );
  const totalAmount = items.reduce(
    (sum, item) => sum + item.qty * item.price,
    0,
  );
  if (
    data.totalAmount != null &&
    Math.abs(Number(data.totalAmount) - totalAmount) > 0.001
  )
    throw new AppError("Total does not match the order items.", 400);
  return { ...data, supplier, items, totalAmount };
};

export const mergeDeliveryItems = (current, updates) => {
  if (!Array.isArray(updates) || !updates.length)
    throw new AppError("Delivery items are required.", 400);
  const existing = Array.isArray(current.items) ? current.items : [];
  return updates.map((item) => {
    const match = existing.find(
      (entry) =>
        (item._id && idOf(entry._id) === idOf(item._id)) ||
        (item.productId && idOf(entry.productId) === idOf(item.productId)),
    );
    if (!match)
      throw new AppError("Delivery item does not belong to this order.", 403);
    if (
      item.deliveredQuantity != null &&
      (!Number.isInteger(Number(item.deliveredQuantity)) ||
        Number(item.deliveredQuantity) < 0 ||
        (match.qty != null &&
          Number(item.deliveredQuantity) > Number(match.qty)))
    ) {
      throw new AppError(
        "Delivered quantity must be between zero and ordered quantity.",
        400,
      );
    }
    return {
      ...(typeof match.toObject === "function" ? match.toObject() : match),
      ...item,
    };
  });
};
