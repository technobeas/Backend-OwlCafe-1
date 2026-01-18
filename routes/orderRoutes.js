const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const mongoose = require("mongoose");
const auth = require("../middleware/auth");
const Product = require("../models/Product");
const verifyTableSession = require("../middleware/verifyTableSession");
const TableSession = require("../models/TableSession");

/* ========================= */
/* CREATE ORDER */
/* ========================= */

async function incrementOrderCount(items) {
  for (const item of items) {
    if (!item.productId) continue;

    await Product.findByIdAndUpdate(item.productId, {
      $inc: { orderCount: item.qty },
    });
  }
}

router.post("/", verifyTableSession, async (req, res) => {
  const { items } = req.body;

  // // ❌ Table already occupied by SOMEONE ELSE
  // const existing = await Order.findOne({
  //   tableNo: req.tableSession.tableNo,
  //   paid: false,
  //   closedAt: { $exists: false },
  // });

  // 1️⃣ Check if ANY active order exists for table
  const existing = await Order.findOne({
    tableNo: req.tableSession.tableNo,
    paid: false,
    closedAt: { $exists: false },
  });

  // 2️⃣ Block only if DIFFERENT session
  if (existing && existing.orderToken !== req.tableSession.token) {
    return res.status(409).json({
      msg: "Table is already occupied by another guest",
    });
  }

  // 3️⃣ Same session already has order → block duplicate
  if (existing) {
    return res.status(409).json({
      msg: "Order already exists for this table",
    });
  }

  const order = await Order.create({
    ...req.body,
    status: "pending",
    addOns: [],
    total: req.body.total || 0,
    tableNo: req.tableSession.tableNo,
    orderToken: req.tableSession.token,
    items: req.body.items,
  });

  // update product orderCount
  await incrementOrderCount(req.body.items);
  req.app.get("io").emit("productsUpdated");

  req.app.get("io").emit("refreshOrders");
  res.json(order);
});

/* ========================= */
/* KITCHEN ORDERS (🔥 MOVE UP) */
/* ========================= */
router.get("/kitchen", async (req, res) => {
  const orders = await Order.find({
    status: { $in: ["pending", "making", "ready"] },
  }).sort({ createdAt: -1 });

  res.json(orders);
});

/* ========================= */
/* ADD-ON ITEMS */
/* ========================= */

router.put("/:id/addon", async (req, res) => {
  const order = await Order.findById(req.params.id);

  if (!order) {
    return res.status(404).json({ msg: "Order not found" });
  }

  if (order.status === "ready" || order.status === "served") {
    return res.status(400).json({
      msg: "Order is already ready. Add-on not allowed.",
    });
  }

  // ➕ push addon
  order.addOns.push({
    items: req.body.items,
    addedAt: new Date(),
  });

  await incrementOrderCount(req.body.items);
  req.app.get("io").emit("productsUpdated");

  // 🔁 RE-CALCULATE TOTAL (🔥 IMPORTANT)
  const itemsTotal = order.items.reduce((sum, i) => sum + i.price * i.qty, 0);

  const addOnsTotal = order.addOns.reduce((sum, addon) => {
    return sum + addon.items.reduce((aSum, a) => aSum + a.price * a.qty, 0);
  }, 0);

  order.total = itemsTotal + addOnsTotal;

  await order.save();

  const io = req.app.get("io");
  io.emit("refreshOrders");

  res.json(order);
});

router.put("/addon/by-table", verifyTableSession, async (req, res) => {
  const { items } = req.body;

  // 🔍 Find ANY active order for this table
  const order = await Order.findOne({
    tableNo: req.tableSession.tableNo,
    orderToken: req.tableSession.token,
    paid: false,
    closedAt: { $exists: false },
  });

  // ❌ No order at all → frontend may create new
  if (!order) {
    return res.status(404).json({
      msg: "No active order",
    });
  }

  // 🔐 DIFFERENT CUSTOMER

  // ✅ SAME CUSTOMER BUT ORDER READY
  if (order.status === "ready") {
    return res.status(400).json({
      msg: "Your order is already ready",
      code: "ORDER_READY",
    });
  }

  // ❌ ORDER CLOSED
  if (order.status === "served" || order.paid) {
    return res.status(410).json({
      msg: "Order already closed",
    });
  }

  // ➕ ALLOW ADD-ON
  order.addOns.push({
    items,
    addedAt: new Date(),
  });

  await incrementOrderCount(items);
  req.app.get("io").emit("productsUpdated");

  const itemsTotal = order.items.reduce((s, i) => s + i.price * i.qty, 0);
  const addOnsTotal = order.addOns.reduce(
    (s, a) => s + a.items.reduce((x, y) => x + y.price * y.qty, 0),
    0
  );

  order.total = itemsTotal + addOnsTotal;

  await order.save();
  req.app.get("io").emit("refreshOrders");

  res.json(order);
});

router.put("/:id/status", auth(["chef"]), async (req, res) => {
  const { status } = req.body;

  const order = await Order.findById(req.params.id);
  if (!order) {
    return res.status(404).json({ msg: "Order not found" });
  }

  // 🔒 Assign chef only once
  if (status === "making") {
    if (order.assignedChef?.userId) {
      return res.status(409).json({
        msg: `Already assigned to ${order.assignedChef.name}`,
      });
    }

    order.assignedChef = {
      userId: req.user._id,
      name: req.user.name,
    };
  }

  order.status = status;
  await order.save();

  req.app.get("io").emit("refreshOrders");
  res.json(order);
});

/* ========================= */
/* PRIORITY */
/* ========================= */
router.put("/:id/priority", async (req, res) => {
  const order = await Order.findByIdAndUpdate(
    req.params.id,
    { isPriority: req.body.isPriority },
    { new: true }
  );

  const io = req.app.get("io");
  io.emit("refreshOrders");

  res.json(order);
});

/* ========================= */
/* GET ALL ORDERS (LAST) */
/* ========================= */
// router.get("/", async (req, res) => {
//   const orders = await Order.find({
//     status: { $ne: "served" },
//   }).sort({ createdAt: -1 });

//   res.json(orders);
// });

// router.get("/", auth(["admin", "waiter", "chef"]), async (req, res) => {
//   const orders = await Order.find({
//     $or: [
//       { status: { $ne: "served" } }, // pending, making, ready
//       { status: "served", paid: false }, // served but unpaid
//     ],
//   }).sort({ createdAt: -1 });

//   res.json(orders);
// });

router.get("/", auth(["admin", "waiter", "chef"]), async (req, res) => {
  const orders = await Order.find({
    paid: false,
    closedAt: { $exists: false },
  }).sort({ createdAt: -1 });

  res.json(orders);
});

/* ========================= */
/* UPDATE ORDER (SERVE / PAID) */
/* ========================= */
// router.put("/:id", async (req, res) => {
//   const updated = await Order.findByIdAndUpdate(req.params.id, req.body, {
//     new: true,
//   });

//   const io = req.app.get("io");
//   io.emit("refreshOrders");

//   res.json(updated);
// });

// router.put("/:id", async (req, res) => {
//   const updated = await Order.findByIdAndUpdate(
//     req.params.id,
//     { $set: req.body }, // ✅ SAFE UPDATE
//     { new: true }
//   );

//   const io = req.app.get("io");
//   io.emit("refreshOrders");

//   res.json(updated);
// });

router.put("/:id", async (req, res) => {
  const allowedUpdates = {};
  const allowedFields = ["status", "paid", "isPriority"];

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      allowedUpdates[field] = req.body[field];
    }
  });

  // 🔓 RELEASE TABLE WHEN PAID
  if (req.body.paid === true) {
    allowedUpdates.closedAt = new Date();
    const order = await Order.findById(req.params.id);
    if (order) {
      await TableSession.updateOne(
        { token: order.orderToken },
        { isActive: false }
      );
    }
  }

  const updated = await Order.findByIdAndUpdate(
    req.params.id,
    { $set: allowedUpdates },
    { new: true }
  );

  req.app.get("io").emit("refreshOrders");
  res.json(updated);
});

/* ========================= */
/* ORDER HISTORY (ADMIN) */
/* ========================= */
// router.get("/history", async (req, res) => {
//   const orders = await Order.find({
//     status: "served",
//     paid: true,
//   }).sort({ createdAt: -1 });

//   res.json(orders);
// });

// routes/orderRoutes.js
router.get("/history", async (req, res) => {
  const orders = await Order.find({
    status: "served",
    paid: true,
  }).sort({ updatedAt: -1 });

  res.json(orders);
});

/* ========================= */
/* GET ORDER BY ID */
/* ========================= */
// router.get("/:id", async (req, res) => {
//   const order = await Order.findById(req.params.id);

//   if (!order) {
//     return res.status(404).json(null);
//   }

//   res.json(order);
// });

router.get("/:id", async (req, res) => {
  const order = await Order.findOne({
    _id: req.params.id,
    closedAt: { $exists: false },
  });

  if (!order) {
    return res.status(404).json(null);
  }

  res.json(order);
});

/* ========================= */
/* PAYMENT / CLOSE ORDER */
/* ========================= */

router.put("/:id/pay", async (req, res) => {
  const order = await Order.findById(req.params.id);

  if (!order) {
    return res.status(404).json({ msg: "Order not found" });
  }

  order.paid = true;
  order.closedAt = new Date(); // 🔓 RELEASE TABLE
  await order.save();

  await TableSession.updateOne(
    { token: order.orderToken },
    { isActive: false }
  );

  // OPTIONAL: emit socket update
  req.app.get("io").emit("refreshOrders");

  res.json(order);
});

router.put("/:id/items/add", auth(["waiter"]), async (req, res) => {
  const { items } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ msg: "Items array required" });
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    return res.status(404).json({ msg: "Order not found" });
  }

  // if (["ready", "served"].includes(order.status)) {
  //   return res.status(400).json({
  //     msg: "Cannot add items to ready/served order",
  //   });
  // }

  if (!["pending", "making"].includes(order.status)) {
    return res.status(400).json({
      msg: "Add-ons allowed only for active orders",
    });
  }

  // ✅ ALWAYS ADD AS ADD-ON
  order.addOns.push({
    items,
    addedAt: new Date(),
  });

  // ✅ update product order count
  for (const item of items) {
    await Product.findByIdAndUpdate(item.productId, {
      $inc: { orderCount: item.qty },
    });
  }

  // ✅ RECALCULATE TOTAL
  const itemsTotal = order.items.reduce((sum, i) => sum + i.price * i.qty, 0);

  const addOnsTotal = order.addOns.reduce(
    (sum, addon) => sum + addon.items.reduce((s, i) => s + i.price * i.qty, 0),
    0
  );

  order.total = itemsTotal + addOnsTotal;

  await order.save();
  req.app.get("io").emit("refreshOrders");

  res.json(order);
});

// router.put("/:id/items/remove", auth(["waiter"]), async (req, res) => {
//   const { index } = req.body;

//   const order = await Order.findById(req.params.id);
//   if (!order) return res.status(404).json({ msg: "Order not found" });

//   if (order.status !== "pending") {
//     return res.status(400).json({
//       msg: "Items can be removed only when order is pending",
//     });
//   }

//   const item = order.items[index];
//   if (!item) return res.status(404).json({ msg: "Item not found" });

//   // subtract only THIS item
//   order.total -= item.price * item.qty;

//   // remove only ONE
//   order.items.splice(index, 1);

//   await order.save();
//   req.app.get("io").emit("refreshOrders");

//   res.json(order);
// });

router.put("/:id/items/remove", auth(["waiter"]), async (req, res) => {
  const { itemId } = req.body;

  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ msg: "Order not found" });

  if (order.status !== "pending") {
    return res.status(400).json({
      msg: "Items can be removed only when order is pending",
    });
  }

  const item = order.items.id(itemId);
  if (!item) return res.status(404).json({ msg: "Item not found" });

  order.total -= item.price * item.qty;
  item.remove();

  await order.save();
  req.app.get("io").emit("refreshOrders");

  res.json(order);
});

// router.put("/:id/addons/remove", auth(["waiter"]), async (req, res) => {
//   const { addonIndex, itemIndex } = req.body;

//   if (addonIndex === undefined || itemIndex === undefined) {
//     return res.status(400).json({
//       msg: "addonIndex and itemIndex are required",
//     });
//   }

//   const order = await Order.findById(req.params.id);
//   if (!order) {
//     return res.status(404).json({ msg: "Order not found" });
//   }

//   if (order.status !== "pending") {
//     return res.status(400).json({
//       msg: "Cannot remove add-ons after order is ready",
//     });
//   }

//   const addon = order.addOns[addonIndex];
//   if (!addon) {
//     return res.status(404).json({ msg: "Add-on not found" });
//   }

//   const item = addon.items[itemIndex];
//   if (!item) {
//     return res.status(404).json({ msg: "Item not found" });
//   }

//   // ✅ subtract ONLY this item
//   order.total -= item.price * item.qty;

//   // ✅ remove only ONE item
//   addon.items.splice(itemIndex, 1);

//   // ✅ remove empty add-on block
//   if (addon.items.length === 0) {
//     order.addOns.splice(addonIndex, 1);
//   }

//   await order.save();
//   req.app.get("io").emit("refreshOrders");

//   res.json(order);
// });

router.put("/:id/addons/remove", auth(["waiter"]), async (req, res) => {
  const { addonId, itemId } = req.body;

  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ msg: "Order not found" });

  if (order.status !== "pending") {
    return res.status(400).json({
      msg: "Cannot remove add-ons after order is ready",
    });
  }

  const addon = order.addOns.id(addonId);
  if (!addon) return res.status(404).json({ msg: "Add-on not found" });

  const item = addon.items.id(itemId);
  if (!item) return res.status(404).json({ msg: "Item not found" });

  order.total -= item.price * item.qty;
  item.remove();

  if (addon.items.length === 0) {
    addon.remove();
  }

  await order.save();
  req.app.get("io").emit("refreshOrders");

  res.json(order);
});

// router.put("/:id/items/qty", auth(["waiter"]), async (req, res) => {
//   const { index, delta } = req.body; // delta = +1 or -1

//   const order = await Order.findById(req.params.id);
//   if (!order) return res.status(404).json({ msg: "Order not found" });

//   if (order.status !== "pending") {
//     return res.status(400).json({
//       msg: "Item quantity can be changed only when order is pending",
//     });
//   }

//   const item = order.items[index];
//   if (!item) return res.status(404).json({ msg: "Item not found" });

//   item.qty += delta;

//   // ❌ qty goes to zero → remove item
//   if (item.qty <= 0) {
//     order.total -= item.price * (item.qty + 1);
//     order.items.splice(index, 1);
//   } else {
//     order.total += item.price * delta;
//   }

//   await order.save();
//   req.app.get("io").emit("refreshOrders");

//   res.json(order);
// });

router.put("/:id/items/qty", auth(["waiter"]), async (req, res) => {
  const { itemId, delta } = req.body;

  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ msg: "Order not found" });

  if (order.status !== "pending") {
    return res.status(400).json({
      msg: "Item quantity can be changed only when order is pending",
    });
  }

  const item = order.items.id(itemId);
  if (!item) return res.status(404).json({ msg: "Item not found" });

  item.qty += delta;

  if (item.qty <= 0) {
    order.total -= item.price * (item.qty + 1);
    item.remove();
  } else {
    order.total += item.price * delta;
  }

  await order.save();
  req.app.get("io").emit("refreshOrders");

  res.json(order);
});

// router.put("/:id/addons/qty", auth(["waiter"]), async (req, res) => {
//   const { addonIndex, itemIndex, delta } = req.body;

//   const order = await Order.findById(req.params.id);
//   if (!order) return res.status(404).json({ msg: "Order not found" });

//   if (order.status !== "pending") {
//     return res.status(400).json({
//       msg: "Cannot modify add-ons after order is ready",
//     });
//   }

//   const addon = order.addOns[addonIndex];
//   if (!addon) return res.status(404).json({ msg: "Add-on not found" });

//   const item = addon.items[itemIndex];
//   if (!item) return res.status(404).json({ msg: "Item not found" });

//   item.qty += delta;

//   if (item.qty <= 0) {
//     order.total -= item.price * (item.qty + 1);
//     addon.items.splice(itemIndex, 1);
//   } else {
//     order.total += item.price * delta;
//   }

//   // remove empty addon
//   if (addon.items.length === 0) {
//     order.addOns.splice(addonIndex, 1);
//   }

//   await order.save();
//   req.app.get("io").emit("refreshOrders");

//   res.json(order);
// });

router.put("/:id/addons/qty", auth(["waiter"]), async (req, res) => {
  const { addonId, itemId, delta } = req.body;

  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ msg: "Order not found" });

  if (order.status !== "pending") {
    return res.status(400).json({
      msg: "Cannot modify add-ons after order is ready",
    });
  }

  const addon = order.addOns.id(addonId);
  if (!addon) return res.status(404).json({ msg: "Add-on not found" });

  const item = addon.items.id(itemId);
  if (!item) return res.status(404).json({ msg: "Item not found" });

  item.qty += delta;

  if (item.qty <= 0) {
    order.total -= item.price * (item.qty + 1);
    item.remove();
  } else {
    order.total += item.price * delta;
  }

  if (addon.items.length === 0) {
    addon.remove();
  }

  await order.save();
  req.app.get("io").emit("refreshOrders");

  res.json(order);
});

module.exports = router;
