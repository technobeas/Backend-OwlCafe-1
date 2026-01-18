const express = require("express");
const crypto = require("crypto");
const TableSession = require("../models/TableSession");
const Order = require("../models/Order");
const QR_SECRET = process.env.QR_SECRET;
const router = express.Router();

router.get("/s/:payload", async (req, res) => {
  try {
    // 1️⃣ Decode payload
    const decoded = JSON.parse(
      Buffer.from(req.params.payload, "base64url").toString(),
    );

    const { t: tableNo, h } = decoded;

    // 2️⃣ Verify signature
    const expected = crypto
      .createHmac("sha256", QR_SECRET)
      .update(String(tableNo))
      .digest("hex")
      .slice(0, 12);

    if (h !== expected) {
      return res.status(403).send("Invalid QR");
    }

    // 3️⃣ Reuse or create session (QR OR WAITER)
    let session = await TableSession.findOne({
      tableNo,
      isActive: true,
    });

    if (!session) {
      const token = `QR-${Date.now()}-${tableNo}`;

      session = await TableSession.create({
        tableNo,
        token,
        approved: true,
        isActive: true,
      });
    }

    // 4️⃣ Redirect to frontend
    const CLIENT_URL = process.env.CLIENT_URL;
    res.redirect(`${CLIENT_URL}/app/${tableNo}?token=${session.token}`);
  } catch (err) {
    res.status(400).send("Invalid QR format");
  }
});

router.get("/takeaway/:payload", async (req, res) => {
  try {
    const decoded = JSON.parse(
      Buffer.from(req.params.payload, "base64url").toString(),
    );

    const { h } = decoded;

    const expected = crypto
      .createHmac("sha256", QR_SECRET)
      .update("TAKEAWAY")
      .digest("hex")
      .slice(0, 12);

    if (h !== expected) {
      return res.status(403).send("Invalid QR");
    }

    // 🔥 ALWAYS generate NEW token per scan
    const token = `TK-${crypto.randomUUID()}`;

    const CLIENT_URL = process.env.CLIENT_URL;
    res.redirect(`${CLIENT_URL}/takeaway?token=${token}`);
  } catch {
    res.status(400).send("Invalid QR format");
  }
});

module.exports = router;
