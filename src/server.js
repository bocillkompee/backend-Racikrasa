
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const db = require("./config/database");
const authRoutes = require("./routes/authRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const orderRoutes = require("./routes/orderRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const userRoutes = require("./routes/userRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/test-db", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT 1 AS ok");
    res.status(200).json({
      message: "Koneksi ke database berhasil",
      data: rows,
    });
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({
      message: "Koneksi ke database gagal",
      error: error.message,
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/users", userRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Endpoint tidak ditemukan" });
});

app.use((error, req, res, next) => {
  if (
    error.code === "LIMIT_FILE_SIZE" ||
    error.message === "Format gambar harus JPG, PNG, atau WEBP"
  ) {
    return res.status(400).json({ message: error.message });
  }

  console.error("Unhandled error:", error);
  return res.status(500).json({
    message: "Terjadi kesalahan pada server",
  });
});

const PORT = process.env.PORT || 3000;

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
