const mongoose = require("mongoose");

const loanRepaymentSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        loanId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Loan",
            required: true
        },

        amount: {
            type: Number,
            required: true,
            min: 1,
            validate: Number.isSafeInteger
        },

        paymentDate: {
            type: Date,
            required: true,
            default: Date.now
        },

        notes: {
            type: String,
            trim: true,
            maxlength: 300
        },

        transactionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Transaction"
        }
    },
    {
        timestamps: true
    }
);

loanRepaymentSchema.index({
    userId: 1,
    loanId: 1,
    paymentDate: -1
});

const LoanRepayment = mongoose.model(
    "LoanRepayment",
    loanRepaymentSchema,
    "loanRepayments"
);

module.exports = LoanRepayment;