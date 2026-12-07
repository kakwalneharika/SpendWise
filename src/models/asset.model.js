const mongoose = require("mongoose");

const assetSchema = new mongoose.Schema(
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

        assetType: {
            type: String,
            required: true,
            enum: [
                "cash",
                "bank_balance",
                "investment",
                "property",
                "vehicle",
                "gold",
                "other"
            ]
        },

        currentValue: {
            type: Number,
            required: true,
            min: 0,
            validate: Number.isSafeInteger
        },

        valuationDate: {
            type: Date,
            required: true,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

assetSchema.index({ userId: 1, assetType: 1 });

const Asset = mongoose.model("Asset", assetSchema, "assets");

module.exports = Asset;