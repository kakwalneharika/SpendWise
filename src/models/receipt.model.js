const mongoose = require("mongoose");

const receiptSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        fileName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 255
        },

        fileUrl: {
            type: String,
            required: true,
            trim: true
        },

        merchant: {
            type: String,
            trim: true,
            maxlength: 100
        },

        amount: {
            type: Number,
            min: 0,
            validate: Number.isSafeInteger
        },

        purchaseDate: {
            type: Date
        },

        suggestedCategoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category"
        },

        verificationStatus: {
            type: String,
            enum: ["pending", "verified", "rejected"],
            default: "pending"
        }
    },
    {
        timestamps: true
    }
);

receiptSchema.index({ userId: 1, createdAt: -1 });

const Receipt = mongoose.model("Receipt", receiptSchema, "receipts");

module.exports = Receipt;