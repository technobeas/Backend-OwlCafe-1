const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const Product = require("../models/Product");
const verifyTakeaway = require("../middleware/verifyTakeaway");

/* ========================= */
/* CREATE TAKEAWAY ORDER */
/* ========================= */
router.post("/", verifyTakeaway, async (req, res) => {
  const { items, total } = req.body;

  // const existing = await Order.findOne({
  //   orderToken: req.takeawayToken,
  //   orderType: "takeaway",
  //   paid: false,
  //   closedAt: { $exists: false },
  // });

  // if (existing) {
  //   return res
  //     .status(409)
  //     .json({ msg: "Active takeaway order already exists" });
  // }

  const existing = await Order.findOne({
    orderToken: req.takeawayToken,
    orderType: "takeaway",
    paid: false,
    closedAt: { $exists: false },
  });

  if (existing) {
    return res.status(409).json({
      msg: "Takeaway order already placed",
    });
  }

  const order = await Order.create({
    orderType: "takeaway",
    orderToken: req.takeawayToken,
    items,
    total,
    addOns: [],
    status: "pending",
  });

  // 🔥 update popularity
  for (const item of items) {
    await Product.findByIdAndUpdate(item.productId, {
      $inc: { orderCount: item.qty },
    });
  }

  req.app.get("io").emit("refreshOrders");
  res.json(order);
});

/* ========================= */
/* ADD-ON (TAKEAWAY) */
/* ========================= */
// router.put("/addon", verifyTakeaway, async (req, res) => {
//   const { items } = req.body;

//   const order = await Order.findOne({
//     orderToken: req.takeawayToken,
//     orderType: "takeaway",
//     paid: false,
//     closedAt: { $exists: false },
//   });

//   if (!order) {
//     return res.status(404).json({ msg: "No active takeaway order" });
//   }

//   if (order.status === "ready") {
//     return res.status(400).json({ msg: "Order already ready" });
//   }

//   order.addOns.push({ items });

//   // recalc total
//   const itemsTotal = order.items.reduce((s, i) => s + i.price * i.qty, 0);
//   const addOnsTotal = order.addOns.reduce(
//     (s, a) => s + a.items.reduce((x, y) => x + y.price * y.qty, 0),
//     0
//   );

//   order.total = itemsTotal + addOnsTotal;
//   await order.save();

//   req.app.get("io").emit("refreshOrders");
//   res.json(order);
// });

router.put("/addon", verifyTakeaway, async (req, res) => {
  return res.status(400).json({
    msg: "Add-ons are not allowed for takeaway orders",
  });
});

/* ========================= */
/* GET ACTIVE TAKEAWAY ORDER */
/* ========================= */
router.get("/active", verifyTakeaway, async (req, res) => {
  const order = await Order.findOne({
    orderToken: req.takeawayToken,
    orderType: "takeaway",
    paid: false,
    closedAt: { $exists: false },
  });

  res.json(order || null);
});

module.exports = router;
