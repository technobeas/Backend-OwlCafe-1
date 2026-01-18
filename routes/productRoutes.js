const router = require("express").Router();
const Product = require("../models/Product");

const auth = require("../middleware/auth");

const multer = require("multer");
const upload = multer({ dest: "uploads/" });

const cloudinary = require("../utils/cloudinary");
const fs = require("fs");

/* 🔥 ADD THIS HELPER HERE */
const getPublicId = (url) => {
  const parts = url.split("/");
  const file = parts[parts.length - 1];
  return file.split(".")[0];
};

// /* GET PRODUCTS */
// router.get("/", async (req, res) => {
//   const { page = 1, search = "", category = "" } = req.query;

//   const query = {
//     title: { $regex: search, $options: "i" },
//   };

//   if (category) query.category = category;

//   const products = await Product.find(query)
//     .skip((page - 1) * 10)
//     .limit(10);

//   res.json(products);
// });

router.get("/", async (req, res) => {
  const { page = 1, limit = 10, search = "", category = "" } = req.query;

  const query = {
    title: { $regex: search, $options: "i" },
  };

  if (category) query.category = category;

  const pageNum = Math.max(Number(page), 1);
  const limitNum = Math.max(Number(limit), 1);

  const totalCount = await Product.countDocuments(query);

  const products = await Product.find(query)
    .skip((pageNum - 1) * limitNum)
    .limit(limitNum);

  res.json({
    products,
    totalPages: Math.ceil(totalCount / limitNum),
    page: pageNum,
  });
});

/* ===================== */
/* GET PRODUCTS (ADMIN) */
/* ===================== */
/* GET ALL PRODUCTS (PAGINATION) */
router.get("/Allproducts", async (req, res) => {
  try {
    const { page = 1, limit = 10, search = "", category = "" } = req.query;

    const query = {
      title: { $regex: search, $options: "i" },
    };

    if (category) query.category = category;

    const pageNum = Math.max(Number(page), 1);
    const limitNum = Math.max(Number(limit), 1);

    const totalCount = await Product.countDocuments(query);

    const products = await Product.find(query)
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .sort({ createdAt: -1 });

    res.json({
      products,
      totalPages: Math.ceil(totalCount / limitNum),
      totalCount,
      page: pageNum,
      limit: limitNum,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Failed to fetch products" });
  }
});

/* TOGGLE AVAILABILITY */
router.put("/:id/availability", async (req, res) => {
  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { isAvailable: req.body.isAvailable },
    { new: true }
  );

  const io = req.app.get("io");
  io.emit("updateMenuAvailability", product);

  res.json(product);
});

/* ===================== */
/* ADD PRODUCT (ADMIN) */
/* ===================== */
router.post("/", auth(["admin"]), upload.single("image"), async (req, res) => {
  try {
    console.log("BODY:", req.body);
    console.log("FILE:", req.file);

    if (!req.file) {
      return res.status(400).json({ msg: "Image required" });
    }

    // 🔥 Upload to Cloudinary
    const result = await cloudinary.uploader.upload(req.file.path);

    // 🔥 Parse ingredients safely
    let ingredients = [];
    if (req.body.ingredients) {
      ingredients = JSON.parse(req.body.ingredients);
    }

    const product = await Product.create({
      title: req.body.title,
      description: req.body.description,
      price: Number(req.body.price),
      category: req.body.category,
      image: result.secure_url,

      isPopular: req.body.isPopular === "true",
      makingTime: Number(req.body.makingTime),
      ingredients,
    });

    // 🔥 Remove local file
    fs.unlinkSync(req.file.path);

    // 🔥 Real-time update
    const io = req.app.get("io");
    io.emit("menuUpdated");

    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Product creation failed" });
  }
});

/* ===================== */
/* DELETE PRODUCT */
/* ===================== */
// router.delete("/:id", auth(["admin"]), async (req, res) => {
//   await Product.findByIdAndDelete(req.params.id);

//   const io = req.app.get("io");
//   io.emit("menuUpdated");

//   res.json({ msg: "Product deleted" });
// });

router.delete("/:id", auth(["admin"]), async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ msg: "Not found" });

  // 🔥 delete cloudinary image
  const publicId = product.image.split("/").pop().split(".")[0];
  await cloudinary.uploader.destroy(publicId);

  await product.deleteOne();

  const io = req.app.get("io");
  io.emit("menuUpdated");

  res.json({ msg: "Product deleted" });
});

router.put(
  "/:id",
  auth(["admin"]),
  upload.single("image"),
  async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ msg: "Not found" });

    let imageUrl = product.image;

    if (req.file) {
      const oldPublicId = product.image.split("/").pop().split(".")[0];
      await cloudinary.uploader.destroy(oldPublicId);

      const result = await cloudinary.uploader.upload(req.file.path);
      imageUrl = result.secure_url;
      fs.unlinkSync(req.file.path);
    }

    const updateData = {};

    if (req.body.title !== undefined) updateData.title = req.body.title;
    if (req.body.description !== undefined)
      updateData.description = req.body.description;
    if (req.body.category !== undefined)
      updateData.category = req.body.category;

    if (req.body.price !== undefined && req.body.price !== "")
      updateData.price = Number(req.body.price);

    if (req.body.makingTime !== undefined && req.body.makingTime !== "")
      updateData.makingTime = Number(req.body.makingTime);

    if (req.body.ingredients !== undefined) {
      updateData.ingredients = req.body.ingredients
        .split(",")
        .map((i) => i.trim());
    }

    if (req.body.isPopular !== undefined) {
      updateData.isPopular = req.body.isPopular === "true";
    }

    if (req.file) updateData.image = imageUrl;

    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true }
    );

    req.app.get("io").emit("menuUpdated");
    res.json(updated);
  }
);

module.exports = router;
