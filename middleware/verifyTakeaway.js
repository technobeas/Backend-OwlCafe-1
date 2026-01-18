module.exports = function verifyTakeaway(req, res, next) {
  const token =
    req.headers["x-takeaway-token"] || req.body?.orderToken || req.query?.token;

  if (!token) {
    return res.status(401).json({ msg: "Takeaway token required" });
  }

  req.takeawayToken = token;
  next();
};
