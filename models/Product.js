const mongoose = require("mongoose");

const ProductSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  price: { type: Number, required: true },
  image: String, // Cloudinary URL
  category: String,

  isAvailable: { type: Boolean, default: true },
  isPopular: { type: Boolean, default: false },

  orderCount: { type: Number, default: 0 },
  likes: { type: Number, default: 0 },

  makingTime: Number, // minutes
  ingredients: [String],
});

module.exports = mongoose.model("Product", ProductSchema);
