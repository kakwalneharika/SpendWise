const mongoose = require("mongoose");

const loanSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        direction: {
            type: String,
            required: true,
            enum: ["borrowed", "lent"]
        },

        personOrInstitution: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },

        principalAmount: {
            type: Number,
            required: true,
            min: 1,
            validate: Number.isSafeInteger
        },

        outstandingAmount: {
            type: Number,
            required: true,
            min: 0,
            validate: Number.isSafeInteger
        },

        interestRate: {
            type: Number,
            min: 0,
            max: 100
        },

        startDate: {
            type: Date,
            required: true
        },

        dueDate: {
            type: Date
        },

        status: {
            type: String,
            enum: ["active", "paid", "overdue", "cancelled"],
            default: "active"
        }
    },
    {
        timestamps: true
    }
);

loanSchema.index({ userId: 1, status: 1 });

const Loan = mongoose.model("Loan", loanSchema, "loans");

module.exports = Loan;