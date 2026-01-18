const express = require("express");
const TableSession = require("../models/TableSession");
const auth = require("../middleware/auth");
const Order = require("../models/Order");

const router = express.Router();

/* ========================= */
/* 📊 GET ALL LIVE TABLES */
/* ========================= */
router.get("/live", auth(["admin", "waiter"]), async (req, res) => {
  const sessions = await TableSession.find({
    isActive: true,
  }).sort({ createdAt: 1 });

  res.json(sessions);
});

/* ========================= */
/* ❌ RELEASE TABLE */
/* ========================= */
router.delete("/:tableNo", auth(["admin", "waiter"]), async (req, res) => {
  const tableNo = Number(req.params.tableNo);

  // 🔒 Close any active orders on this table
  await Order.updateMany(
    {
      tableNo,
      paid: false,
      closedAt: { $exists: false },
    },
    {
      $set: {
        closedAt: new Date(),
      },
    }
  );

  // 🔓 Deactivate table session(s)
  await TableSession.updateMany(
    { tableNo, isActive: true },
    { isActive: false }
  );

  // 🔔 Notify clients
  req.app.get("io").emit("refreshOrders");
  req.app.get("io").emit("tableReleased", { tableNo });

  res.json({ msg: "Table released" });
});

router.post("/manual", auth(["admin", "waiter"]), async (req, res) => {
  const { tableNo } = req.body;

  if (!tableNo) {
    return res.status(400).json({ msg: "Table number required" });
  }

  // block if table already active
  const existing = await TableSession.findOne({
    tableNo,
    isActive: true,
  });

  if (existing) {
    return res.status(409).json({
      msg: "Table already active",
    });
  }

  const token = `WAITER-${Date.now()}-${tableNo}`;

  const session = await TableSession.create({
    tableNo,
    token,
    approved: true,
    isActive: true,
  });

  res.json(session);
});

module.exports = router;
