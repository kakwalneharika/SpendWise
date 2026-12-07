const mongoose = require("mongoose");

const savingsContributionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        goalId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SavingsGoal",
            required: true
        },

        amount: {
            type: Number,
            required: true,
            min: 1,
            validate: Number.isSafeInteger
        },

        contributionDate: {
            type: Date,
            required: true,
            default: Date.now
        },

        notes: {
            type: String,
            trim: true,
            maxlength: 300
        }
    },
    {
        timestamps: true
    }
);

savingsContributionSchema.index({
    userId: 1,
    goalId: 1,
    contributionDate: -1
});

const SavingsContribution = mongoose.model(
    "SavingsContribution",
    savingsContributionSchema,
    "savingsContributions"
);

module.exports = SavingsContribution;