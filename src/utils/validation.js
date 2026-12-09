class ValidationError extends Error {}

const PAYMENT_METHODS = ["tunai", "transfer"];
const ORDER_STATUSES = ["pending", "processing", "completed", "cancelled"];

const STATUS_TRANSITIONS = {
  pending: ["processing", "cancelled"],
  processing: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

function cleanText(value, maxLength = 100) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function integer(value) {
  if (typeof value === "number") {
    return Number.isInteger(value) ? value : null;
  }

  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) {
    return null;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function normalizeOrderItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ValidationError("Pesanan harus memiliki minimal satu produk");
  }

  if (items.length > 30) {
    throw new ValidationError("Maksimal 30 produk per pesanan");
  }

  const seen = new Set();
  const normalized = items.map((item) => {
    if (!item || typeof item !== "object") {
      throw new ValidationError("Item pesanan tidak valid");
    }

    const productId = integer(item.product_id);
    const quantity = integer(item.quantity);

    if (productId === null || productId <= 0) {
      throw new ValidationError("ID produk tidak valid");
    }

    if (quantity === null || quantity <= 0 || quantity > 99) {
      throw new ValidationError("Jumlah produk harus antara 1 dan 99");
    }

    if (seen.has(productId)) {
      throw new ValidationError("Produk yang sama tidak boleh diulang dalam pesanan");
    }

    seen.add(productId);
    return { product_id: productId, quantity };
  });

  return normalized;
}

function normalizePaymentMethod(value) {
  const method = cleanText(value, 30).toLowerCase();

  if (!PAYMENT_METHODS.includes(method)) {
    throw new ValidationError("Metode pembayaran harus tunai atau transfer");
  }

  return method;
}

function normalizePrice(value) {
  const price = integer(value);

  if (price === null || price <= 0) {
    throw new ValidationError("Harga harus berupa angka bulat lebih dari nol");
  }

  return price;
}

function canChangeStatus(current, next) {
  if (current === next) return false;
  return (STATUS_TRANSITIONS[current] || []).includes(next);
}

module.exports = {
  ValidationError,
  PAYMENT_METHODS,
  ORDER_STATUSES,
  STATUS_TRANSITIONS,
  cleanText,
  integer,
  normalizeOrderItems,
  normalizePaymentMethod,
  normalizePrice,
  canChangeStatus,
};
