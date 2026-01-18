const router = require("express").Router();
const bcrypt = require("bcryptjs");
const auth = require("../middleware/auth");
const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");

/* ======================
   USERS (ADMIN ONLY)
====================== */

router.post("/register-user", auth(["admin"]), async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!["waiter", "chef"].includes(role)) {
      return res.status(400).json({ msg: "Invalid role" });
    }

    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(400).json({ msg: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
    });

    res.json({
      msg: "User created",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

/* GET STAFF */
router.get("/users", auth(["admin"]), async (req, res) => {
  try {
    const users = await User.find({ role: { $ne: "admin" } }).select(
      "-password"
    );
    res.json(users);
  } catch {
    res.status(500).json({ msg: "Server error" });
  }
});

/* ======================
   PRODUCTS
====================== */

router.get("/products", auth(["admin"]), async (req, res) => {
  try {
    res.json(await Product.find());
  } catch {
    res.status(500).json({ msg: "Server error" });
  }
});

/* ======================
   ORDERS
====================== */

router.get("/orders/live", auth(["admin"]), async (req, res) => {
  try {
    res.json(await Order.find({ paid: false }));
  } catch {
    res.status(500).json({ msg: "Server error" });
  }
});

router.get("/orders/history", auth(["admin"]), async (req, res) => {
  try {
    res.json(await Order.find({ paid: true }));
  } catch {
    res.status(500).json({ msg: "Server error" });
  }
});

/* ======================
   TABLE STATUS
====================== */

router.get("/tables", auth(["admin"]), async (req, res) => {
  try {
    const orders = await Order.find().select("table items paid createdAt");
    res.json(orders);
  } catch {
    res.status(500).json({ msg: "Server error" });
  }
});

// router.put("/users/:id/toggle", auth(["admin"]), async (req, res) => {
//   const user = await User.findById(req.params.id);
//   user.active = !user.active;
//   await user.save();
//   res.json({ active: user.active });
// });

router.put("/users/:id/toggle", auth(["admin"]), async (req, res) => {
  const user = await User.findById(req.params.id);
  user.active = !user.active;
  await user.save();

  // 🔥 REAL-TIME KICK IF DISABLED
  if (!user.active) {
    const io = req.app.get("io"); // 👈 important
    io.emit("userDisabled", user._id.toString());
  }

  res.json({ active: user.active });
});

router.put("/users/:id/password", auth(["admin"]), async (req, res) => {
  const bcrypt = require("bcryptjs");
  const hashed = await bcrypt.hash(req.body.password, 10);
  await User.findByIdAndUpdate(req.params.id, { password: hashed });
  res.json({ msg: "Password updated" });
});

/* ======================
   DELETE USER (ADMIN ONLY)
====================== */

router.delete("/users/:id", auth(["admin"]), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ msg: "User not found" });
    }

    // ❌ Safety: never allow deleting admin
    if (user.role === "admin") {
      return res.status(403).json({ msg: "Cannot delete admin user" });
    }

    await User.findByIdAndDelete(req.params.id);

    // 🔥 Optional: notify frontend in real-time
    const io = req.app.get("io");
    io.emit("userDeleted", req.params.id);

    res.json({ msg: "User deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

module.exports = router;
