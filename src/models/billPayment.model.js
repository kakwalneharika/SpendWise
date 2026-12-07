const mongoose = require("mongoose");

const billPaymentSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        billId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Bill",
            required: true
        },

        // Payment amount in paise
        amount: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Payment amount must be a valid integer."
            }
        },

        paymentDate: {
            type: Date,
            required: true,
            default: Date.now
        },

        // Optional link to an existing expense transaction
        transactionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Transaction",
            default: null
        },

        notes: {
            type: String,
            trim: true,
            maxlength: 300,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

// Payment history lookup
billPaymentSchema.index({
    userId: 1,
    billId: 1,
    paymentDate: -1
});

// Prevent linking the same expense transaction
// to multiple bill payments.
billPaymentSchema.index(
    { transactionId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            transactionId: { $type: "objectId" }
        }
    }
);

const BillPayment = mongoose.model(
    "BillPayment",
    billPaymentSchema,
    "billPayments"
);

module.exports = BillPayment;