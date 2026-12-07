const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createNotification,
    getNotifications,
    getNotificationById,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification
} = require("../controllers/notification.controller");

router.use(protect);

router.post("/", createNotification);
router.get("/", getNotifications);

// Keep this route before /:id
router.patch("/mark-all-read", markAllNotificationsAsRead);

router.get("/:id", getNotificationById);
router.patch("/:id/read", markNotificationAsRead);
router.delete("/:id", deleteNotification);

module.exports = router;