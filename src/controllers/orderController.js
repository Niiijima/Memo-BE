import Order from "../models/Order.js";
import Product from "../models/Product.js";

// POST /api/orders
export const createOrder = async (req, res) => {
  try {
    const { items, deliveryMethod = "delivery", shippingAddress = "", pickupStation = "" } = req.body;

    if (!items?.length) {
      return res.status(400).json({ message: "Order items are required" });
    }
    if (deliveryMethod === "delivery" && !shippingAddress.trim()) {
      return res.status(400).json({ message: "Shipping address is required for delivery" });
    }
    if (deliveryMethod === "pickup" && !pickupStation.trim()) {
      return res.status(400).json({ message: "Pickup station is required for pickup" });
    }

    let totalAmount = 0;
    const orderItems = [];
    const decremented = [];

    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) {
        return res.status(404).json({ message: `Product not found: ${item.productId}` });
      }

      // Atomic stock check & decrement to avoid race conditions
      const updated = await Product.findOneAndUpdate(
        { _id: product._id, stock: { $gte: item.qty } },
        { $inc: { stock: -item.qty } },
        { new: true }
      );

      if (!updated) {
        // Roll back earlier items if one fails
        for (const prev of decremented) {
          await Product.findByIdAndUpdate(prev.productId, { $inc: { stock: prev.qty } });
        }
        return res.status(400).json({ message: `Insufficient stock for ${product.name}` });
      }

      decremented.push({ productId: product._id, qty: item.qty });
      totalAmount += product.price * item.qty;
      orderItems.push({
        product: product._id,
        name: product.name,
        price: product.price,
        qty: item.qty,
      });
    }

    const order = await Order.create({
      user: req.user._id,
      items: orderItems,
      totalAmount,
      deliveryMethod,
      shippingAddress: deliveryMethod === "delivery" ? shippingAddress.trim() : "",
      pickupStation: deliveryMethod === "pickup" ? pickupStation.trim() : "",
      paymentMethod: deliveryMethod === "pickup" ? "pay_on_pickup" : "pay_on_delivery",
      paymentStatus: "unpaid",
      orderStatus: "pending",
    });

    res.status(201).json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/orders/mine
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/orders/:id
export const getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate("user", "name email");
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (order.user._id.toString() !== req.user._id.toString() && req.user.role !== "admin") {
      return res.status(403).json({ message: "Not authorized" });
    }

    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// PATCH /api/orders/:id/status (admin)
export const updateOrderStatus = async (req, res) => {
  try {
    const { orderStatus, paymentStatus } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    // Restore stock once if transitioning to cancelled
    if (orderStatus === "cancelled" && order.orderStatus !== "cancelled") {
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.qty } });
      }
    }

    if (orderStatus) order.orderStatus = orderStatus;
    if (paymentStatus) {
      order.paymentStatus = paymentStatus;
      if (paymentStatus === "paid" && !order.paidAt) {
        order.paidAt = new Date();
      }
    }

    await order.save();
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};