const TableSession = require("../models/TableSession");

module.exports = async function verifyTableSession(req, res, next) {
  const token =
    req.headers["x-table-token"] || req.query.token || req.body?.orderToken;

  if (!token) {
    return res.status(401).json({ msg: "QR scan required" });
  }

  const session = await TableSession.findOne({
    token,
    isActive: true,
  });

  if (!session) {
    return res.status(403).json({ msg: "Invalid or expired QR" });
  }

  req.tableSession = session;
  next();
};
