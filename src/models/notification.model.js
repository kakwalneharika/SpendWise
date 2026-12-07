const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },

        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: 500
        },

        type: {
            type: String,
            required: true,
            enum: [
                "bill_reminder",
                "budget_alert",
                "subscription_reminder",
                "savings_update",
                "loan_reminder",
                "system"
            ]
        },

        isRead: {
            type: Boolean,
            default: false
        },

        scheduledAt: {
            type: Date
        }
    },
    {
        timestamps: true
    }
);

notificationSchema.index({
    userId: 1,
    isRead: 1,
    createdAt: -1
});

const Notification = mongoose.model(
    "Notification",
    notificationSchema,
    "notifications"
);

module.exports = Notification;