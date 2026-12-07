const db = require("../config/database");

const getSummary = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT
         (SELECT COUNT(*) FROM products WHERE is_active = 1) AS total_products,
         (SELECT COUNT(*) FROM categories) AS total_categories,
         COUNT(*) AS total_orders,
         COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_orders,
         COALESCE(SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END), 0) AS processing_orders,
         COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_orders,
          COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_orders,
          COALESCE(SUM(CASE WHEN status = 'completed' THEN total_price ELSE 0 END), 0) AS total_revenue,
          COALESCE(SUM(CASE WHEN status IN ('pending', 'processing') THEN total_price ELSE 0 END), 0) AS active_order_value
       FROM orders`,
    );

    const [recentOrders] = await db.execute(
      `SELECT orders.id, orders.total_price, orders.status,
              orders.payment_method, orders.created_at,
              users.name AS customer_name
       FROM orders
       JOIN users ON orders.user_id = users.id
       ORDER BY orders.id DESC
       LIMIT 5`,
    );

    return res.status(200).json({
      message: "Ringkasan dashboard berhasil diambil",
      data: { ...rows[0], recent_orders: recentOrders },
    });
  } catch (error) {
    console.error("Get dashboard summary error:", error);
    return res.status(500).json({ message: "Gagal mengambil ringkasan dashboard" });
  }
};

module.exports = { getSummary };
