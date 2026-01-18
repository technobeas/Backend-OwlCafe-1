const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  role: {
    type: String,
    enum: ["admin", "waiter", "chef"],
    required: true,
  },
  active: {
    type: Boolean,
    default: true, // 🔥 enable / disable
  },
});

module.exports = mongoose.model("User", UserSchema);
