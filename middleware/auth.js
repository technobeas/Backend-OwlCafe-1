// const jwt = require("jsonwebtoken");
// const User = require("../models/User");

// module.exports = (roles = []) => {
//   return async (req, res, next) => {
//     try {
//       const authHeader = req.headers.authorization;
//       if (!authHeader) {
//         return res.status(401).json({ msg: "No token provided" });
//       }

//       const token = authHeader.split(" ")[1];
//       const decoded = jwt.verify(token, process.env.JWT_SECRET);

//       // 🔥 FETCH USER FROM DB
//       const user = await User.findById(decoded.id);

//       if (!user) {
//         return res.status(401).json({ msg: "User not found" });
//       }

//       // 🔥 BLOCK DISABLED USERS
//       if (!user.active) {
//         return res.status(403).json({ msg: "Account disabled" });
//       }

//       // 🔐 ROLE CHECK
//       if (roles.length && !roles.includes(user.role)) {
//         return res.status(403).json({ msg: "Access denied" });
//       }

//       req.user = user;
//       next();
//     } catch (err) {
//       return res.status(401).json({ msg: "Invalid token" });
//     }
//   };
// };

// Below is working
// const jwt = require("jsonwebtoken");
// const User = require("../models/User");

// module.exports = (roles = []) => {
//   return async (req, res, next) => {
//     try {
//       const authHeader = req.headers.authorization;
//       if (!authHeader || !authHeader.startsWith("Bearer ")) {
//         return res.status(401).json({ msg: "No token provided" });
//       }

//       const token = authHeader.split(" ")[1];

//       const decoded = jwt.verify(token, process.env.JWT_SECRET);

//       const userId = decoded.id || decoded.userId;

//       const user = await User.findById(userId);
//       if (!user) {
//         return res.status(401).json({ msg: "User not found" });
//       }

//       if (!user.active) {
//         return res.status(403).json({ msg: "Account disabled" });
//       }

//       if (roles.length && !roles.includes(user.role)) {
//         return res.status(403).json({ msg: "Access denied" });
//       }

//       req.user = user;
//       next();
//     } catch (err) {
//       return res.status(401).json({ msg: "Invalid or expired token" });
//     }
//   };
// };

const jwt = require("jsonwebtoken");
const User = require("../models/User");

module.exports = (roles = []) => {
  return async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ msg: "No token provided" });
      }

      const token = authHeader.split(" ")[1];

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const userId = decoded.id || decoded.userId;

      const user = await User.findById(userId);
      if (!user) {
        return res.status(401).json({ msg: "User not found" });
      }

      if (!user.active) {
        return res.status(403).json({ msg: "Account disabled" });
      }

      if (roles.length && !roles.includes(user.role)) {
        return res.status(403).json({ msg: "Access denied" });
      }

      req.user = user;
      next();
    } catch (err) {
      return res.status(401).json({ msg: "Invalid or expired token" });
    }
  };
};
