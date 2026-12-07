const express = require("express");
const router = express.Router();

const { registerUser, loginUser } = require("../controllers/auth.controller");
const { protect } = require("../middleware/auth.middleware");
const { authLimiter } = require("../middleware/rate-limit.middleware");

// User Registration
router.post("/register", authLimiter, registerUser);

// User Login
router.post("/login", authLimiter, loginUser);

// Verify Authentication
router.get("/verify", protect, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Authentication verified successfully.",
        user: req.user
    });
});

module.exports = router;