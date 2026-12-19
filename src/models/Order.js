import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  qty: { type: Number, required: true, min: 1 },
});

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    items: [orderItemSchema],
    totalAmount: { type: Number, required: true }, // in Naira
    deliveryMethod: {
      type: String,
      enum: ["delivery", "pickup"],
      required: true,
      default: "delivery",
    },
    shippingAddress: {
      type: String,
      required: function () {
        return this.deliveryMethod === "delivery";
      },
      default: "",
    },
    pickupStation: {
      type: String,
      required: function () {
        return this.deliveryMethod === "pickup";
      },
      default: "",
    },
    paymentMethod: {
      type: String,
      enum: ["pay_on_delivery", "pay_on_pickup"],
      default: "pay_on_delivery",
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid"],
      default: "unpaid",
    },
    orderStatus: {
      type: String,
      enum: ["pending", "ready_for_pickup", "out_for_delivery", "delivered", "cancelled"],
      default: "pending",
    },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model("Order", orderSchema);