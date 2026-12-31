import {
  saveProductService,
  updateProductService,
  deleteProductService,
  getAllProductService,
  getProductForSupplierService,
} from "../services/index.js";
import Success from "../utils/success.js";

export const saveProductController = async (req, res) => {
  try {
    const product = await saveProductService(req.body, req.user);
    res.json(Success(product, " Successfully Product Added."));
  } catch (err) {
    res.status(err.status).json(err.message);
  }
};

export const updateProductController = async (req, res) => {
  try {
    const product = await updateProductService(
      req.params.id,
      req.body,
      req.user,
    );
    res.json(Success(product, "Successfully Product Updated."));
  } catch (err) {
    res.status(err.status).json(err.message);
  }
};

export const deleteProductController = async (req, res) => {
  try {
    const product = await deleteProductService(req.params.id, req.user);
    res.json(Success(product, "Successfully product Deleted."));
  } catch (err) {
    res.status(err.status).json(err.message);
  }
};

export const getProductController = async (req, res) => {
  try {
    const products = await getAllProductService(req.user);
    return res.json(Success(products, "Successfully products fetched."));
  } catch (err) {
    return res.status(err.status).json(err.message);
  }
};

export const getProductSupplierController = async (req, res) => {
  try {
    const supplierID = req.user.role === "SUPPLIER" ? req.user.supplier : null;
    if (!supplierID) return res.status(403).json("Forbidden");
    const products = await getProductForSupplierService(supplierID);
    return res.json(Success(products, "Successfully products fetched."));
  } catch (err) {
    return res.status(err.status).json(err.message);
  }
};
