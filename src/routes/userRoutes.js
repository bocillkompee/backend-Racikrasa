const express = require("express");
const router = express.Router();

const { getUsers } = require("../controllers/userController");
const { verifyToken } = require("../middleware/authMiddleware");
const { verifyRole } = require("../middleware/roleMiddleware");

router.get("/", verifyToken, verifyRole("admin"), getUsers);

module.exports = router;
