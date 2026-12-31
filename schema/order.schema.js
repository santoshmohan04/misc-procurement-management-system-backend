import { Joi } from "celebrate";

export const CreateOrderBodySchema = Joi.object({
  orderType: Joi.string().required(),
  description: Joi.string().required(),
  customerName: Joi.string().optional(),
  totalAmount: Joi.number().min(0).optional(),
  items: Joi.array().items({
    productId: Joi.string().length(24).hex().required(),
    name: Joi.string().optional(),
    price: Joi.number().min(0).optional(),
    qty: Joi.number().integer().positive().required(),
  }),
  status: Joi.string().valid("PLACED").required(),
  requiredDate: Joi.date().required(),
  supplier: Joi.string().length(24).hex().required(),
  deliveryAddress: Joi.string().required(),
});

export const OrderIdSchema = Joi.object({
  orderId: Joi.string().length(24).hex(),
});

export const UpdateOrderBodySchema = Joi.object({
  orderType: Joi.string().optional(),
  description: Joi.string().optional(),
  customerName: Joi.string().optional(),
  items: Joi.array().items({
    productId: Joi.string().length(24).hex().optional(),
    qty: Joi.number().optional(),
    name: Joi.string().optional(),
    price: Joi.number().min(0).optional(),
    available: Joi.string().valid("PENDING", "No", "YES").optional(),
    deliveredQuantity: Joi.number().optional(),
  }),
  approval: Joi.string().valid("PENDING", "REJECTED", "APPROVED").optional(),
  status: Joi.string()
    .valid("PLACED", "PROCEED", "INPROGRESS", "DELEVERED")
    .optional(),
  requiredDate: Joi.date().optional(),
  supplier: Joi.string().length(24).hex().optional(),
  deliveryAddress: Joi.string().optional(),
  deliveredDate: Joi.date().optional(),
  rejectionNote: Joi.string().optional(),
  isReceiptPrinted: Joi.boolean().optional(),
});
