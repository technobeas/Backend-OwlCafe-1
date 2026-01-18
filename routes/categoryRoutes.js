const router = require("express").Router();
const Category = require("../models/Category");
const auth = require("../middleware/auth");

const multer = require("multer");
const upload = multer({ dest: "uploads/" });

const cloudinary = require("../utils/cloudinary");
const fs = require("fs");

const { io } = require("../server");

/* ===================== */
/* GET ALL CATEGORIES */
/* ===================== */
router.get("/", async (req, res) => {
  const categories = await Category.find().sort({ createdAt: -1 });
  res.json(categories);
});

/* ===================== */
/* ADD CATEGORY (ADMIN) */
/* ===================== */

router.post("/", auth(["admin"]), upload.single("image"), async (req, res) => {
  try {
    if (!req.file || !req.body.title) {
      return res.status(400).json({ msg: "Title & image required" });
    }

    const result = await cloudinary.uploader.upload(req.file.path);

    const category = await Category.create({
      title: req.body.title,
      image: result.secure_url,
    });

    fs.unlinkSync(req.file.path);

    // 🔥 CORRECT SOCKET EMIT
    const io = req.app.get("io");
    io.emit("categoriesUpdated");

    res.json(category);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Category add failed" });
  }
});

router.put("/:id/active", auth(["admin"]), async (req, res) => {
  const category = await Category.findByIdAndUpdate(
    req.params.id,
    { isActive: req.body.isActive },
    { new: true }
  );

  req.app.get("io").emit("categoriesUpdated");
  res.json(category);
});

router.put(
  "/:id",
  auth(["admin"]),
  upload.single("image"),
  async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ msg: "Not found" });

    let imageUrl = category.image;

    if (req.file) {
      const oldPublicId = category.image.split("/").pop().split(".")[0];
      await cloudinary.uploader.destroy(oldPublicId);

      const result = await cloudinary.uploader.upload(req.file.path);
      imageUrl = result.secure_url;
      fs.unlinkSync(req.file.path);
    }

    category.title = req.body.title ?? category.title;
    category.image = imageUrl;

    await category.save();

    req.app.get("io").emit("categoriesUpdated");
    res.json(category);
  }
);

router.delete("/:id", auth(["admin"]), async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) return res.status(404).json({ msg: "Not found" });

  const publicId = category.image.split("/").pop().split(".")[0];
  await cloudinary.uploader.destroy(publicId);

  await category.deleteOne();

  req.app.get("io").emit("categoriesUpdated");
  res.json({ msg: "Category deleted" });
});

module.exports = router;
