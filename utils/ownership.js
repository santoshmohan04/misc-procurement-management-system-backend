import AppError from "./appError.js";

export const idOf = (value) => {
  if (!value) return "";
  if (typeof value === "object") return String(value._id || value.id || "");
  return String(value);
};

export const isReviewer = (user) =>
  ["ADMIN", "SENIOR", "PROCUREMENT", "PROCUREMENTSTAFF"].includes(user?.role);

export const requireRole = (user, roles) => {
  if (!roles.includes(user?.role)) throw new AppError("Forbidden", 403);
};

export const requireOwned = (record, user, field) => {
  if (!record) throw new AppError("Record not found.", 404);
  if (
    user?.role === "ADMIN" ||
    (isReviewer(user) && field === "approval") ||
    (user?.role === "SITE_MANAGER" &&
      field === "manager" &&
      idOf(record.manager || record.managerID) === idOf(user._id)) ||
    (user?.role === "SUPPLIER" &&
      field === "supplier" &&
      idOf(user.supplier) &&
      idOf(record.supplier || record.supplierID) === idOf(user.supplier))
  )
    return record;
  throw new AppError("Forbidden", 403);
};

export const canMutateOrder = (record, user) => {
  if (!record) throw new AppError("Order not found.", 404);
  if (
    user?.role === "ADMIN" ||
    (user?.role === "SITE_MANAGER" &&
      idOf(record.manager) === idOf(user._id)) ||
    (user?.role === "SUPPLIER" &&
      idOf(user.supplier) &&
      idOf(record.supplier) === idOf(user.supplier))
  )
    return record;
  if (isReviewer(user)) return record;
  throw new AppError("Forbidden", 403);
};

export const orderAccess = (record, user) => {
  if (!record) throw new AppError("Order not found.", 404);
  if (
    isReviewer(user) ||
    (user?.role === "SITE_MANAGER" &&
      idOf(record.manager) === idOf(user._id)) ||
    (user?.role === "SUPPLIER" &&
      idOf(user.supplier) &&
      idOf(record.supplier) === idOf(user.supplier))
  )
    return record;
  throw new AppError("Forbidden", 403);
};

export const safeFields = (data, allowed) => {
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw new AppError("Invalid update.", 400);
  if (
    Object.keys(data).some(
      (key) =>
        key.startsWith("$") || key.includes(".") || !allowed.includes(key),
    )
  ) {
    throw new AppError("Invalid or forbidden field.", 400);
  }
  return Object.fromEntries(
    Object.entries(data).filter(([key]) => allowed.includes(key)),
  );
};

export const orderFields = (user, data) => {
  if (user?.role === "ADMIN")
    return safeFields(data, [
      "approval",
      "status",
      "rejectionNote",
      "requiredDate",
      "deliveryAddress",
      "deliveredDate",
      "isReceiptPrinted",
    ]);
  if (user?.role === "SUPPLIER") {
    const safe = safeFields(data, ["items", "deliveredDate", "rejectionNote"]);
    if (safe.items) {
      if (!Array.isArray(safe.items))
        throw new AppError("Invalid delivery items.", 400);
      safe.items = safe.items.map((item) =>
        safeFields(item, [
          "_id",
          "productId",
          "available",
          "deliveredQuantity",
        ]),
      );
    }
    return safe;
  }
  if (user?.role === "SITE_MANAGER")
    return safeFields(data, [
      "orderType",
      "description",
      "customerName",
      "items",
      "requiredDate",
      "supplier",
      "deliveryAddress",
      "status",
    ]);
  if (isReviewer(user))
    return safeFields(data, [
      "approval",
      "status",
      "rejectionNote",
      "requiredDate",
      "deliveryAddress",
      "deliveredDate",
      "isReceiptPrinted",
    ]);
  throw new AppError("Forbidden", 403);
};

export const ownershipFilter = (user, field) => {
  if (isReviewer(user)) return {};
  if (user?.role === "SITE_MANAGER" && field === "manager")
    return { manager: user._id };
  if (user?.role === "SUPPLIER" && field === "supplier") {
    if (!user.supplier) throw new AppError("Supplier is not assigned.", 403);
    return { supplier: user.supplier };
  }
  throw new AppError("Forbidden", 403);
};
