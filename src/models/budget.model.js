const mongoose = require("mongoose");

const budgetSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            default: null
        },

        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 80
        },

        amount: {
            type: Number,
            required: true,
            min: 1,
            validate: Number.isSafeInteger
        },

        period: {
            type: String,
            required: true,
            enum: ["weekly", "monthly", "yearly", "custom"]
        },

        startDate: {
            type: Date,
            required: true
        },

        endDate: {
            type: Date,
            required: true,
            validate: {
                validator: function (value) {
                    return value >= this.startDate;
                },
                message: "End date must be after start date."
            }
        }
    },
    {
        timestamps: true
    }
);

budgetSchema.index({ userId: 1, startDate: -1 });

const Budget = mongoose.model("Budget", budgetSchema, "budgets");

module.exports = Budget;