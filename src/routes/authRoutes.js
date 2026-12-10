const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  logoutUser,
  getProfile,
  updateProfile,
} = require("../controllers/authController");
const { verifyToken } = require("../middleware/authMiddleware");
const { verifyRole } = require("../middleware/roleMiddleware");

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/logout", verifyToken, logoutUser);

router.get("/customer", verifyToken, verifyRole("customer"), (req, res) => {
  res.status(200).json({
    message: "Akses customer terverifikasi",
    data: { user: req.user },
  });
});

router.get("/cashier", verifyToken, verifyRole("cashier"), (req, res) => {
  res.status(200).json({
    message: "Akses kasir terverifikasi",
    data: { user: req.user },
  });
});

router.get("/admin", verifyToken, verifyRole("admin"), (req, res) => {
  res.status(200).json({
    message: "Akses admin terverifikasi",
    data: { user: req.user },
  });
});

router.get("/profile", verifyToken, getProfile);
router.put("/profile", verifyToken, updateProfile);

module.exports = router;
