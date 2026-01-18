const mongoose = require("mongoose");

const TableSessionSchema = new mongoose.Schema(
  {
    tableNo: {
      type: Number,
      required: true,
      index: true,
    },

    token: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("TableSession", TableSessionSchema);
