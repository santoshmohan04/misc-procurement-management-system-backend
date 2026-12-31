import mongoose from "mongoose";

const { Schema } = mongoose;

const OrderSchema = new Schema({
  orderType: String,
  description: String,
  customerName: String,
  totalAmount: Number,
  items: [
    {
      productId: {
        type: Schema.Types.ObjectId,
        ref: "Product",
      },
      qty: Number,
      name: String,
      price: Number,
      available: {
        type: String,
        default: "PENDING",
      },
      deliveredQuantity: Number,
    },
  ],
  approval: {
    type: String,
    default: "PENDING",
  },
  status: {
    type: String,
    default: "PLACED",
  },
  requiredDate: Date,
  manager: {
    type: Schema.Types.ObjectId,
    ref: "User",
  },
  supplier: {
    type: Schema.Types.ObjectId,
    ref: "Supplier",
  },
  deliveryAddress: String,
  deliveredDate: Date,
  rejectionNote: {
    type: String,
    default: "Order was not rejected",
  },
  isReceiptPrinted: {
    type: Boolean,
    default: false,
  },
});

OrderSchema.index({
  description: "text",
  orderType: "text",
  deliveryAddress: "text",
});

export const Order = mongoose.model("Order", OrderSchema);
