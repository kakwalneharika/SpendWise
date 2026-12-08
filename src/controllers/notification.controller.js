const mongoose = require("mongoose");
const Notification = require("../models/notification.model");

const VALID_TYPES = [
    "bill_reminder",
    "budget_alert",
    "subscription_reminder",
    "savings_update",
    "loan_reminder",
    "system"
];

const parseDate = (value) => {
    if (typeof value !== "string" || !value.trim()) {
        return null;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
};

// CREATE NOTIFICATION
const createNotification = async (req, res) => {
    try {
        const { title, message, type, scheduledAt } = req.body;

        if (!title || !message || !type) {
            return res.status(400).json({
                success: false,
                message: "Title, message and type are required."
            });
        }

        if (
            typeof title !== "string" ||
            title.trim().length < 1 ||
            title.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Title cannot exceed 100 characters."
            });
        }

        if (
            typeof message !== "string" ||
            message.trim().length < 1 ||
            message.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Message cannot exceed 500 characters."
            });
        }

        if (!VALID_TYPES.includes(type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification type."
            });
        }

        let parsedScheduledAt;

        if (scheduledAt !== undefined && scheduledAt !== null) {
            parsedScheduledAt = parseDate(scheduledAt);

            if (!parsedScheduledAt) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid scheduled date."
                });
            }
        }

        const notification = await Notification.create({
            userId: req.user.userId,
            title: title.trim(),
            message: message.trim(),
            type,
            ...(parsedScheduledAt
                ? { scheduledAt: parsedScheduledAt }
                : {})
        });

        return res.status(201).json({
            success: true,
            message: "Notification created successfully.",
            notification
        });

    } catch (error) {
        console.error("Create Notification Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create notification."
        });
    }
};

// GET ALL NOTIFICATIONS
const getNotifications = async (req, res) => {
    try {
        const filter = {
            userId: req.user.userId
        };

        if (req.query.isRead !== undefined) {
            if (!["true", "false"].includes(req.query.isRead)) {
                return res.status(400).json({
                    success: false,
                    message: "isRead must be true or false."
                });
            }

            filter.isRead = req.query.isRead === "true";
        }

        if (req.query.type) {
            if (!VALID_TYPES.includes(req.query.type)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid notification type filter."
                });
            }

            filter.type = req.query.type;
        }

        const notifications = await Notification.find(filter)
            .sort({ createdAt: -1, _id: -1 });

        const unreadCount = await Notification.countDocuments({
            userId: req.user.userId,
            isRead: false
        });

        return res.status(200).json({
            success: true,
            count: notifications.length,
            unreadCount,
            notifications
        });

    } catch (error) {
        console.error("Get Notifications Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch notifications."
        });
    }
};

// GET SINGLE NOTIFICATION
const getNotificationById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const notification = await Notification.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            notification
        });

    } catch (error) {
        console.error("Get Notification Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch notification."
        });
    }
};

// MARK ONE NOTIFICATION AS READ
const markNotificationAsRead = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: id,
                userId: req.user.userId
            },
            {
                $set: { isRead: true }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read.",
            notification
        });

    } catch (error) {
        console.error("Mark Notification Read Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update notification."
        });
    }
};

// MARK ALL NOTIFICATIONS AS READ
const markAllNotificationsAsRead = async (req, res) => {
    try {
        const result = await Notification.updateMany(
            {
                userId: req.user.userId,
                isRead: false
            },
            {
                $set: { isRead: true }
            }
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read.",
            updatedCount: result.modifiedCount
        });

    } catch (error) {
        console.error("Mark All Notifications Read Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update notifications."
        });
    }
};

// DELETE NOTIFICATION
const deleteNotification = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const notification = await Notification.findOneAndDelete({
            _id: id,
            userId: req.user.userId
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification deleted successfully."
        });

    } catch (error) {
        console.error("Delete Notification Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete notification."
        });
    }
};

module.exports = {
    createNotification,
    getNotifications,
    getNotificationById,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification
};