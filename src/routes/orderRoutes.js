const express = require("express");
const router = express.Router();

const {
  createOrder,
  getMyOrder,
  getOrderDetail,
  getManagedOrderDetail,
  updateOrderStatus,
  getAllOrders,
} = require("../controllers/orderController");
const { verifyToken } = require("../middleware/authMiddleware");
const { verifyRole } = require("../middleware/roleMiddleware");

router.post("/", verifyToken, verifyRole("customer"), createOrder);
router.get(
  "/my-orders",
  verifyToken,
  verifyRole("customer"),
  getMyOrder,
);
router.get("/:id/detail", verifyToken, verifyRole("admin", "cashier"), getManagedOrderDetail);
router.get("/:id", verifyToken, verifyRole("customer"), getOrderDetail);
router.put(
  "/:id/status",
  verifyToken,
  verifyRole("admin", "cashier"),
  updateOrderStatus,
);
router.get("/", verifyToken, verifyRole("admin", "cashier"), getAllOrders);

module.exports = router;
