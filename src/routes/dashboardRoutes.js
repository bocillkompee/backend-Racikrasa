const express = require("express");
const router = express.Router();

const { getSummary } = require("../controllers/dashboardController");
const { verifyToken } = require("../middleware/authMiddleware");
const { verifyRole } = require("../middleware/roleMiddleware");

router.get(
  "/summary",
  verifyToken,
  verifyRole("admin", "cashier"),
  getSummary,
);

module.exports = router;
