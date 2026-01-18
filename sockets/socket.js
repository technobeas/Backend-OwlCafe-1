const onlineUsers = new Set();
const userSocketMap = new Map(); // userId → socketId

// key = `${tableNo}-${source}`
const activeCalls = new Map();

const serializeCall = (call) => ({
  tableNo: call.tableNo,
  source: call.source,
  handledBy: call.handledBy,
  createdAt: call.createdAt,
});

module.exports = (io) => {
  io.on("connection", (socket) => {
    console.log("Client Connected:", socket.id);

    socket.emit(
      "syncActiveCalls",
      Array.from(activeCalls.values()).map(serializeCall)
    );

    /* =====================
       ONLINE USERS
    ===================== */
    socket.emit("onlineUsers", Array.from(onlineUsers));

    socket.on("userOnline", (userId) => {
      socket.userId = userId;
      onlineUsers.add(userId);
      userSocketMap.set(userId, socket.id);
      io.emit("onlineUsers", Array.from(onlineUsers));

      const calls = Array.from(activeCalls.values()).map(serializeCall);
      socket.emit("syncActiveCalls", calls);
    });

    socket.on("getOnlineUsers", () => {
      socket.emit("onlineUsers", Array.from(onlineUsers));
    });

    socket.on("userOffline", (userId) => {
      onlineUsers.delete(userId);
      userSocketMap.delete(userId);
      io.emit("onlineUsers", Array.from(onlineUsers));
    });

    socket.on("disconnect", () => {
      if (socket.userId) {
        onlineUsers.delete(socket.userId);
        userSocketMap.delete(socket.userId);
        io.emit("onlineUsers", Array.from(onlineUsers));
      }
    });

    /* =====================
       ADMIN → CALL USER
    ===================== */
    socket.on("callUser", ({ userId, from }) => {
      const targetSocketId = userSocketMap.get(userId);
      if (!targetSocketId) return;

      io.to(targetSocketId).emit("adminCall", {
        message: "📣 Admin is calling you",
        from,
      });
    });

    /* =====================
       ORDER EVENTS
    ===================== */
    socket.on("newOrder", (order) => io.emit("orderReceived", order));
    socket.on("updateStatus", (order) => io.emit("statusUpdated", order));
    socket.on("orderUpdated", () => io.emit("refreshOrders"));

    /* =====================
       CALL WAITER (MENU + KITCHEN)
    ===================== */

    socket.on("callWaiter", ({ tableNo, source }) => {
      tableNo = Number(tableNo);
      if (!Number.isInteger(tableNo) || tableNo <= 0) return;

      const key = `${tableNo}-${source}`;

      // ❌ prevent duplicate same-source calls
      if (activeCalls.has(key)) return;

      const call = {
        tableNo,
        source,
        handledBy: null,
        createdAt: Date.now(),
      };

      activeCalls.set(key, call);

      console.log("WAITER CALL:", key);

      // 🔔 emit ONCE
      io.emit("waiterCalled", serializeCall(call));
    });

    /* =====================
       WAITER HANDLES CALL
    ===================== */

    socket.on("handleWaiterCall", ({ tableNo, source, userId, name }) => {
      const key = `${tableNo}-${source}`;
      const call = activeCalls.get(key);

      if (!call || call.handledBy) return;

      call.handledBy = { userId, name };

      io.emit("waiterCallHandled", {
        tableNo,
        source,
        handledBy: call.handledBy,
      });

      // 🧹 remove immediately (or after animation delay)
      setTimeout(() => {
        activeCalls.delete(key);
      }, 3000);
    });

    /* =====================
       PRODUCT AVAILABILITY
    ===================== */
    socket.on("productAvailabilityChanged", (product) => {
      io.emit("updateMenuAvailability", product);
    });
  });
};
