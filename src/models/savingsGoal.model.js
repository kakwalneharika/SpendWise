const mongoose = require("mongoose");

const savingsGoalSchema = new mongoose.Schema(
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
            minlength: 2,
            maxlength: 100
        },

        targetAmount: {
            type: Number,
            required: true,
            min: 1,
            validate: Number.isSafeInteger
        },

        targetDate: {
            type: Date,
            required: true
        },

        description: {
            type: String,
            trim: true,
            maxlength: 500
        },

        status: {
            type: String,
            enum: ["active", "completed", "paused", "cancelled"],
            default: "active"
        }
    },
    {
        timestamps: true
    }
);

savingsGoalSchema.index({ userId: 1, targetDate: 1 });

const SavingsGoal = mongoose.model(
    "SavingsGoal",
    savingsGoalSchema,
    "savingsGoals"
);

module.exports = SavingsGoal;