// const express = require("express");
// const mongoose = require("mongoose");
// const http = require("http");
// const socketIo = require("socket.io");
// const cors = require("cors");

// require("dotenv").config();

// const orderRoutes = require("./routes/orderRoutes");
// const productRoutes = require("./routes/productRoutes");
// const authRoutes = require("./routes/authRoutes");
// const categoryRoutes = require("./routes/categoryRoutes");
// const socketHandler = require("./sockets/socket");

// const app = express();
// const server = http.createServer(app);

// /* ===================== */
// /* SOCKET.IO */
// /* ===================== */
// const io = socketIo(server, {
//   cors: {
//     origin: "http://localhost:5173",
//     methods: ["GET", "POST"],
//   },
// });

// // 🔥 MAKE IO AVAILABLE EVERYWHERE
// app.set("io", io);

// /* ===================== */
// /* MIDDLEWARE */
// /* ===================== */
// app.use(
//   cors({
//     origin: "http://localhost:5173",
//     methods: ["GET", "POST", "PUT", "DELETE"],
//     credentials: true,
//   })
// );

// app.use(express.json());

// /* ===================== */
// /* ROUTES */
// /* ===================== */
// app.use("/orders", orderRoutes);
// app.use("/products", productRoutes);
// app.use("/categories", categoryRoutes);
// app.use("/auth", authRoutes);
// app.use("/admin", require("./routes/adminRoutes"));

// /* ===================== */
// /* SOCKET HANDLER */
// /* ===================== */
// socketHandler(io);

// /* ===================== */
// /* DATABASE */
// /* ===================== */
// mongoose
//   .connect("mongodb://127.0.0.1:27017/restaurant")
//   .then(() => console.log("MongoDB Connected"))
//   .catch(console.error);

// /* ===================== */
// /* START SERVER */
// /* ===================== */
// server.listen(5000, () => {
//   console.log("Server running on port 5000");
// });

const express = require("express");
const mongoose = require("mongoose");
const http = require("http");
const socketIo = require("socket.io");
const cors = require("cors");
require("dotenv").config();

const orderRoutes = require("./routes/orderRoutes");
const productRoutes = require("./routes/productRoutes");
const authRoutes = require("./routes/authRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const adminRoutes = require("./routes/adminRoutes");
const socketHandler = require("./sockets/socket");
const qrRoutes = require("./routes/qrRoutes");
const tableRoutes = require("./routes/tableRoutes");

const app = express();
const server = http.createServer(app);

/* ===================== */
/* ENV VARIABLES */
/* ===================== */
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL;
const MONGO_URI = process.env.MONGO_URI;

/* ===================== */
/* SOCKET.IO */
/* ===================== */
const io = socketIo(server, {
  cors: {
    origin: CLIENT_URL,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Make io available in routes
app.set("io", io);

/* ===================== */
/* MIDDLEWARE */
/* ===================== */
app.use(
  cors({
    origin: CLIENT_URL,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  })
);

app.use(express.json());

/* ===================== */
/* ROUTES */
/* ===================== */
app.use("/qr", qrRoutes);
app.use("/tables", tableRoutes); // ✅ REQUIRED
app.use("/orders", orderRoutes);
app.use("/products", productRoutes);
app.use("/categories", categoryRoutes);
app.use("/auth", authRoutes);
app.use("/admin", adminRoutes);
app.use("/takeaway", require("./routes/takeawayRoutes"));

/* ===================== */
/* SOCKET HANDLER */
/* ===================== */
socketHandler(io);

/* ===================== */
/* DATABASE */
/* ===================== */
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.error("❌ MongoDB Error:", err));

/* ===================== */
/* START SERVER */
/* ===================== */
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
