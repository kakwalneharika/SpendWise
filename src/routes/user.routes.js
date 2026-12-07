const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    getCurrentUser,
    updateCurrentUser,
    updatePreferences,
    updateNotificationPreferences,
    changePassword
} = require("../controllers/user.controller");

// Authentication required for all user routes
router.use(protect);

// User profile
router.get("/me", getCurrentUser);
router.put("/me", updateCurrentUser);

// User preferences
router.put("/preferences", updatePreferences);

// Notification preferences
router.put(
    "/notification-preferences",
    updateNotificationPreferences
);

// Change password
router.put("/change-password", changePassword);

module.exports = router;