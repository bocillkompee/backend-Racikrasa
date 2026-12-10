
const db = require("../config/database");
const {
  ValidationError,
  integer,
  normalizeOrderItems,
  normalizePaymentMethod,
  ORDER_STATUSES,
  canChangeStatus,
} = require("../utils/validation");

const ORDER_COLUMNS = `orders.id, orders.user_id, orders.total_price,
  orders.payment_method, orders.status, orders.order_type,
  orders.address, orders.created_at, orders.updated_at`;

function isValidationError(error) {
  return error instanceof ValidationError;
}

// CREATE ORDER
const createOrder = async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    const items = normalizeOrderItems(req.body.items);
    const paymentMethod = normalizePaymentMethod(req.body.payment_method);
    const userId = req.user.userId;

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const orderItems = [];
    let totalPrice = 0;

    for (const item of items) {
      const [products] = await connection.execute(
        "SELECT id, name, price FROM products WHERE id = ? AND is_active = 1",
        [item.product_id],
      );

      if (products.length === 0) {
        throw new ValidationError(
          `Produk dengan ID ${item.product_id} tidak tersedia`,
        );
      }

      const price = Number(products[0].price);
      const subtotal = price * item.quantity;

      totalPrice += subtotal;

      orderItems.push({
        product_id: item.product_id,
        name: products[0].name,
        quantity: item.quantity,
        price,
        subtotal,
      });
    }

    const [orderResult] = await connection.execute(
      `INSERT INTO orders
       (user_id, total_price, status, payment_method)
       VALUES (?, ?, ?, ?)`,
      [userId, totalPrice, "pending", paymentMethod],
    );

    const orderId = orderResult.insertId;

    for (const item of orderItems) {
      await connection.execute(
        `INSERT INTO order_items
         (order_id, product_id, quantity, price, subtotal)
         VALUES (?, ?, ?, ?, ?)`,
        [
          orderId,
          item.product_id,
          item.quantity,
          item.price,
          item.subtotal,
        ],
      );
    }

    const [orderRows] = await connection.execute(
      `SELECT
         orders.id,
         orders.user_id,
         orders.total_price,
         orders.payment_method,
         orders.status,
         orders.order_type,
         orders.address,
         orders.created_at,
         orders.updated_at,
         users.name AS customer_name
       FROM orders
       JOIN users ON orders.user_id = users.id
       WHERE orders.id = ?`,
      [orderId],
    );

    await connection.commit();
    transactionStarted = false;

    return res.status(201).json({
      message: "Pesanan berhasil dibuat",
      data: {
        ...orderRows[0],
        items: orderItems,
      },
    });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    if (isValidationError(error)) {
      return res.status(400).json({
        message: error.message,
      });
    }

    console.error("Create order error:", error);

    return res.status(500).json({
      message: "Gagal membuat pesanan",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

// GET CUSTOMER ORDERS
const getMyOrder = async (req, res) => {
  try {
    const [orders] = await db.execute(
      `SELECT ${ORDER_COLUMNS}
       FROM orders
       WHERE user_id = ?
       ORDER BY orders.id DESC`,
      [req.user.userId],
    );

    return res.status(200).json({
      message: "Riwayat pesanan berhasil diambil",
      data: orders,
    });
  } catch (error) {
    console.error("Get my orders error:", error);
    return res.status(500).json({
      message: "Gagal mengambil riwayat pesanan",
    });
  }
};

// GET CUSTOMER ORDER DETAIL
const getOrderDetail = async (req, res) => {
  try {
    const orderId = integer(req.params.id);

    if (orderId === null) {
      throw new ValidationError("ID pesanan tidak valid");
    }

    const [orders] = await db.execute(
      `SELECT ${ORDER_COLUMNS}
       FROM orders
       WHERE id = ? AND user_id = ?`,
      [orderId, req.user.userId],
    );

    if (orders.length === 0) {
      return res.status(404).json({
        message: "Pesanan tidak ditemukan",
      });
    }

    const [items] = await db.execute(
      `SELECT products.id AS product_id, products.name AS product_name,
              products.image, order_items.quantity, order_items.price,
              order_items.subtotal
       FROM order_items
       JOIN products ON order_items.product_id = products.id
       WHERE order_items.order_id = ?
       ORDER BY order_items.id`,
      [orderId],
    );

    return res.status(200).json({
      message: "Detail pesanan berhasil diambil",
      data: { ...orders[0], items },
    });
  } catch (error) {
    if (isValidationError(error)) {
      return res.status(400).json({
        message: error.message,
      });
    }

    console.error("Get order detail error:", error);

    return res.status(500).json({
      message: "Gagal mengambil detail pesanan",
    });
  }
};

// GET ADMIN/CASHIER ORDER DETAIL
const getManagedOrderDetail = async (req, res) => {
  try {
    const orderId = integer(req.params.id);

    if (orderId === null) {
      throw new ValidationError("ID pesanan tidak valid");
    }

    const [orders] = await db.execute(
      `SELECT ${ORDER_COLUMNS}, users.name AS customer_name,
              users.email AS customer_email
       FROM orders
       JOIN users ON orders.user_id = users.id
       WHERE orders.id = ?`,
      [orderId],
    );

    if (orders.length === 0) {
      return res.status(404).json({
        message: "Pesanan tidak ditemukan",
      });
    }

    const [items] = await db.execute(
      `SELECT products.id AS product_id, products.name AS product_name,
              products.image, order_items.quantity, order_items.price,
              order_items.subtotal
       FROM order_items
       JOIN products ON order_items.product_id = products.id
       WHERE order_items.order_id = ?
       ORDER BY order_items.id`,
      [orderId],
    );

    return res.status(200).json({
      message: "Detail pesanan berhasil diambil",
      data: { ...orders[0], items },
    });
  } catch (error) {
    if (isValidationError(error)) {
      return res.status(400).json({
        message: error.message,
      });
    }

    console.error("Get managed order detail error:", error);

    return res.status(500).json({
      message: "Gagal mengambil detail pesanan",
    });
  }
};

// UPDATE ORDER STATUS
const updateOrderStatus = async (req, res) => {
  try {
    const orderId = integer(req.params.id);
    const status = req.body.status;

    if (orderId === null) {
      throw new ValidationError("ID pesanan tidak valid");
    }

    if (!ORDER_STATUSES.includes(status)) {
      throw new ValidationError("Status pesanan tidak valid");
    }

    const [orders] = await db.execute(
      "SELECT id, status FROM orders WHERE id = ?",
      [orderId],
    );

    if (orders.length === 0) {
      return res.status(404).json({
        message: "Pesanan tidak ditemukan",
      });
    }

    const currentStatus = orders[0].status;

    if (!canChangeStatus(currentStatus, status)) {
      throw new ValidationError(
        `Status tidak dapat diubah dari ${currentStatus} ke ${status}`,
      );
    }

    await db.execute(
      "UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?",
      [status, orderId],
    );

    return res.status(200).json({
      message: "Status pesanan berhasil diperbarui",
      data: {
        order_id: orderId,
        from: currentStatus,
        status,
      },
    });
  } catch (error) {
    if (isValidationError(error)) {
      return res.status(400).json({
        message: error.message,
      });
    }

    console.error("Update order status error:", error);

    return res.status(500).json({
      message: "Gagal mengubah status pesanan",
    });
  }
};

// GET ALL ORDERS (ADMIN/CASHIER)
const getAllOrders = async (req, res) => {
  try {
    const [orders] = await db.execute(
      `SELECT ${ORDER_COLUMNS}, users.name AS customer_name,
              users.email AS customer_email,
              COUNT(order_items.id) AS item_count,
              COALESCE(SUM(order_items.quantity), 0) AS total_quantity
       FROM orders
       JOIN users ON orders.user_id = users.id
       LEFT JOIN order_items ON order_items.order_id = orders.id
       GROUP BY ${ORDER_COLUMNS}, users.name, users.email
       ORDER BY orders.id DESC`,
    );

    return res.status(200).json({
      message: "Semua pesanan berhasil diambil",
      data: orders,
    });
  } catch (error) {
    console.error("Get all orders error:", error);

    return res.status(500).json({
      message: "Gagal mengambil pesanan",
    });
  }
};

module.exports = {
  createOrder,
  getMyOrder,
  getOrderDetail,
  getManagedOrderDetail,
  updateOrderStatus,
  getAllOrders,
};
