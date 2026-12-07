const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        type: {
            type: String,
            required: true,
            enum: ["income", "expense"]
        },

        amount: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Amount must be a safe integer in paise."
            }
        },

        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            required: true
        },

        title: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },

        paymentMethod: {
            type: String,
            enum: ["cash", "upi", "card", "bank_transfer", "wallet", "other"],
            default: "other"
        },

        transactionDate: {
            type: Date,
            required: true,
            default: Date.now
        },

        notes: {
            type: String,
            trim: true,
            maxlength: 500
        },

        receiptId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Receipt"
        }
    },
    {
        timestamps: true
    }
);

// Database indexes
transactionSchema.index({
    userId: 1,
    transactionDate: -1
});

transactionSchema.index({
    userId: 1,
    categoryId: 1,
    transactionDate: -1
});

const Transaction = mongoose.model(
    "Transaction",
    transactionSchema,
    "transactions"
);

module.exports = Transaction;