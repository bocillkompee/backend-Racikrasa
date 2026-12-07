const db = require("../config/database");

const getUsers = async (req, res) => {
  try {
    const [users] = await db.execute(
      "SELECT id, name, email, role FROM users ORDER BY id DESC",
    );

    return res.status(200).json({
      message: "Data pengguna berhasil diambil",
      data: users,
    });
  } catch (error) {
    console.error("Get users error:", error);
    return res.status(500).json({ message: "Gagal mengambil data pengguna" });
  }
};

module.exports = { getUsers };
