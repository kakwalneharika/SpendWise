const mongoose = require("mongoose");

const liabilitySchema = new mongoose.Schema(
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

        liabilityType: {
            type: String,
            required: true,
            enum: [
                "credit_card",
                "personal_loan",
                "home_loan",
                "vehicle_loan",
                "other"
            ]
        },

        outstandingAmount: {
            type: Number,
            required: true,
            min: 0,
            validate: Number.isSafeInteger
        }
    },
    {
        timestamps: true
    }
);

liabilitySchema.index({ userId: 1, liabilityType: 1 });

const Liability = mongoose.model(
    "Liability",
    liabilitySchema,
    "liabilities"
);

module.exports = Liability;