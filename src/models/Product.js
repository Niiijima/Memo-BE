import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    category: { type: String, required: true },
    price: { type: Number, required: true },
    oldPrice: { type: Number },
    stock: { type: Number, required: true, default: 10 },
    image: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("Product", productSchema);