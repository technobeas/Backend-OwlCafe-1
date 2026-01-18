const mongoose = require("mongoose");

const OrderSchema = new mongoose.Schema(
  {
    /* ===================== */
    /* ORDER IDENTIFIERS */
    /* ===================== */
    orderNo: {
      type: Number,
      unique: true,
    },

    // tableNo: {
    //   type: Number,
    //   required: true,
    //   index: true,
    // },

    tableNo: {
      type: Number,
      required: function () {
        return this.orderType === "dine-in";
      },
      index: true,
    },

    // 🔑 WHO OWNS THIS ORDER
    orderToken: {
      type: String,
      required: true,
      index: true,
    },

    orderType: {
      type: String,
      enum: ["dine-in", "takeaway"],
      default: "dine-in",
    },

    /* ===================== */
    /* ITEMS */
    /* ===================== */
    // items: [
    //   {
    //     productId: {
    //       type: mongoose.Schema.Types.ObjectId,
    //       ref: "Product",
    //     },
    //     title: String,
    //     price: Number,
    //     qty: Number,
    //   },
    // ],

    items: [
      {
        _id: {
          type: mongoose.Schema.Types.ObjectId,
          auto: true,
        },
        productId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
        },
        title: String,
        price: Number,
        qty: Number,
      },
    ],

    /* ===================== */
    /* ADD-ONS */
    /* ===================== */
    // addOns: [
    //   {
    //     items: [
    //       {
    //         productId: {
    //           type: mongoose.Schema.Types.ObjectId,
    //           ref: "Product",
    //         },
    //         title: String,
    //         price: Number,
    //         qty: Number,
    //       },
    //     ],
    //     addedAt: {
    //       type: Date,
    //       default: Date.now,
    //     },
    //   },
    // ],

    addOns: [
      {
        items: [
          {
            _id: {
              type: mongoose.Schema.Types.ObjectId,
              auto: true,
            },
            productId: {
              type: mongoose.Schema.Types.ObjectId,
              ref: "Product",
            },
            title: String,
            price: Number,
            qty: Number,
          },
        ],
        addedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    /* ===================== */
    /* PAYMENT & STATUS */
    /* ===================== */
    total: {
      type: Number,
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "making", "ready", "served"],
      default: "pending",
      index: true,
    },

    isPriority: {
      type: Boolean,
      default: false,
      index: true,
    },

    paid: {
      type: Boolean,
      default: false,
      index: true,
    },
    assignedChef: {
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      name: {
        type: String,
      },
    },
    closedAt: Date,
  },
  { timestamps: true }
);

/* ===================== */
/* AUTO ORDER NUMBER */
/* ===================== */
OrderSchema.pre("save", async function () {
  if (!this.isNew) return;

  const lastOrder = await mongoose
    .model("Order")
    .findOne()
    .sort({ orderNo: -1 });

  this.orderNo = lastOrder ? lastOrder.orderNo + 1 : 1001;
});

/* ✅ THIS WAS MISSING */
module.exports = mongoose.model("Order", OrderSchema);
