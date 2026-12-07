const mongoose = require("mongoose");

const subscriptionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },

        amount: {
            type: Number,
            required: true,
            min: 1,
            validate: Number.isSafeInteger
        },

        billingCycle: {
            type: String,
            required: true,
            enum: ["weekly", "monthly", "quarterly", "yearly"]
        },

        startDate: {
            type: Date,
            required: true
        },

        nextRenewalDate: {
            type: Date,
            required: true
        },

        status: {
            type: String,
            enum: ["active", "paused", "cancelled"],
            default: "active"
        },

        reminderEnabled: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

subscriptionSchema.index({ userId: 1, nextRenewalDate: 1 });

const Subscription = mongoose.model(
    "Subscription",
    subscriptionSchema,
    "subscriptions"
);

module.exports = Subscription;