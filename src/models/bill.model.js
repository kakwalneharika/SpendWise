const mongoose = require("mongoose");

const billSchema = new mongoose.Schema(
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

        // Total bill amount in paise
        amount: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Bill amount must be a valid integer."
            }
        },

        // Total amount paid in paise
        paidAmount: {
            type: Number,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Paid amount must be a valid integer."
            }
        },

        // Remaining amount in paise
        balanceDue: {
            type: Number,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Balance due must be a valid integer."
            }
        },

        dueDate: {
            type: Date,
            required: true
        },

        status: {
            type: String,
            enum: ["unpaid", "partial", "paid", "cancelled"],
            default: "unpaid"
        },

        paidDate: {
            type: Date,
            default: null
        },

        // Kept for compatibility with existing bill records
        transactionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Transaction",
            default: null
        },

        reminderEnabled: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

// Automatically calculate balance and payment status.
billSchema.pre("validate", function () {
    if (
        !Number.isSafeInteger(this.amount) ||
        !Number.isSafeInteger(this.paidAmount)
    ) {
        return;
    }

    if (this.paidAmount > this.amount) {
        this.invalidate(
            "paidAmount",
            "Paid amount cannot exceed the total bill amount."
        );
        return;
    }

    this.balanceDue = this.amount - this.paidAmount;

    // Preserve cancelled status.
    if (this.status === "cancelled") {
        return;
    }

    if (this.paidAmount === 0) {
        this.status = "unpaid";
        this.paidDate = null;
    } else if (this.paidAmount < this.amount) {
        this.status = "partial";
        this.paidDate = null;
    } else {
        this.status = "paid";

        if (!this.paidDate) {
            this.paidDate = new Date();
        }
    }
});

// Database indexes
billSchema.index({ userId: 1, dueDate: 1 });
billSchema.index({ userId: 1, status: 1 });

const Bill = mongoose.model("Bill", billSchema, "bills");

module.exports = Bill;