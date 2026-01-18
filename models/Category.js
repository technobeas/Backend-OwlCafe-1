const mongoose = require("mongoose");

const CategorySchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    image: { type: String, required: true }, // cloudinary url
    isActive: { type: Boolean, default: true }, // 🔥 NEW
  },
  { timestamps: true }
);

module.exports = mongoose.model("Category", CategorySchema);
