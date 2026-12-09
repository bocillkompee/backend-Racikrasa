
const bcrypt = require("bcrypt");
const db = require("../config/database");
const jwt = require("jsonwebtoken");
const { ValidationError, cleanText } = require("../utils/validation");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateCredentials(name, email, password) {
  const cleanName = cleanText(name, 100);
  const cleanEmail = cleanText(email, 100).toLowerCase();

  if (!cleanName) {
    throw new ValidationError("Nama harus diisi");
  }

  if (!EMAIL_PATTERN.test(cleanEmail)) {
    throw new ValidationError("Format email tidak valid");
  }

  if (typeof password !== "string" || password.length < 8) {
    throw new ValidationError("Password minimal 8 karakter");
  }

  return { cleanName, cleanEmail };
}

function isValidationError(error) {
  return error instanceof ValidationError;
}

const registerUser = async (req, res) => {
  try {
    const { cleanName, cleanEmail } = validateCredentials(
      req.body.name,
      req.body.email,
      req.body.password,
    );

    const [existingUser] = await db.execute(
      "SELECT id FROM users WHERE email = ?",
      [cleanEmail],
    );

    if (existingUser.length > 0) {
      return res.status(400).json({ message: "Email sudah terdaftar" });
    }

    const hashedPassword = await bcrypt.hash(req.body.password, 10);

    const [result] = await db.execute(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      [cleanName, cleanEmail, hashedPassword, "customer"],
    );

    return res.status(201).json({
      message: "Registrasi berhasil",
      data: { userId: result.insertId, role: "customer" },
    });
  } catch (error) {
    if (isValidationError(error)) {
      return res.status(400).json({ message: error.message });
    }

    console.error("Register error:", error);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
};

const loginUser = async (req, res) => {
  try {
    const email = cleanText(req.body.email, 100).toLowerCase();
    const password = req.body.password;

    if (!email || typeof password !== "string" || password.length === 0) {
      throw new ValidationError("Email dan password harus diisi");
    }

    const [users] = await db.execute(
      "SELECT id, name, email, password, role FROM users WHERE email = ?",
      [email],
    );

    if (users.length === 0) {
      return res.status(401).json({ message: "Email atau password salah" });
    }

    const user = users[0];
    const passwordMatch = await bcrypt.compare(password, user.password);

    if (!passwordMatch) {
      return res.status(401).json({ message: "Email atau password salah" });
    }

    // Gunakan masa berlaku JWT tetap 7 hari.
    // Tidak bergantung pada JWT_EXPIRES_IN di Vercel.
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET belum dikonfigurasi");
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    return res.status(200).json({
      message: "Login berhasil",
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
    });
  } catch (error) {
    if (isValidationError(error)) {
      return res.status(400).json({ message: error.message });
    }

    console.error("Login error:", error);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
};

const logoutUser = (req, res) => {
  return res.status(200).json({ message: "Logout berhasil" });
};

const getProfile = async (req, res) => {
  try {
    const [users] = await db.execute(
      "SELECT id, name, email, role FROM users WHERE id = ?",
      [req.user.userId],
    );

    if (users.length === 0) {
      return res.status(404).json({ message: "Pengguna tidak ditemukan" });
    }

    return res.status(200).json({
      message: "Berhasil mengambil profil",
      data: users[0],
    });
  } catch (error) {
    console.error("Get profile error:", error);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
};

const updateProfile = async (req, res) => {
  try {
    const cleanName = cleanText(req.body.name, 100);
    const cleanEmail = cleanText(req.body.email, 100).toLowerCase();

    if (!cleanName || !EMAIL_PATTERN.test(cleanEmail)) {
      throw new ValidationError("Nama dan email valid harus diisi");
    }

    const [existingEmail] = await db.execute(
      "SELECT id FROM users WHERE email = ? AND id != ?",
      [cleanEmail, req.user.userId],
    );

    if (existingEmail.length > 0) {
      throw new ValidationError("Email sudah digunakan pengguna lain");
    }

    const [result] = await db.execute(
      "UPDATE users SET name = ?, email = ? WHERE id = ?",
      [cleanName, cleanEmail, req.user.userId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Pengguna tidak ditemukan" });
    }

    return res.status(200).json({
      message: "Profil berhasil diperbarui",
      data: { name: cleanName, email: cleanEmail },
    });
  } catch (error) {
    if (isValidationError(error)) {
      return res.status(400).json({ message: error.message });
    }

    console.error("Update profile error:", error);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
};

module.exports = {
  registerUser,
  loginUser,
  logoutUser,
  getProfile,
  updateProfile,
};
