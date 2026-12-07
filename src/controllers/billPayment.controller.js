const mongoose = require("mongoose");

const Bill = require("../models/bill.model");
const BillPayment = require("../models/billPayment.model");
const Transaction = require("../models/transaction.model");

const convertToPaise = (amount) => {
    if (
        typeof amount !== "number" ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {
        return null;
    }

    const paise = Math.round(amount * 100);

    if (
        !Number.isSafeInteger(paise) ||
        Math.abs(amount * 100 - paise) > 0.000001
    ) {
        return null;
    }

    return paise;
};

const parseDate = (value) => {
    if (value === undefined) {
        return new Date();
    }

    if (typeof value !== "string" || !value.trim()) {
        return null;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
};

// ADD BILL PAYMENT
const addBillPayment = async (req, res) => {
    try {
        const { id: billId } = req.params;
        const userId = req.user.userId;

        const {
            amount,
            paymentDate,
            transactionId,
            notes
        } = req.body || {};

        if (!mongoose.isValidObjectId(billId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bill ID."
            });
        }

        const amountInPaise = convertToPaise(amount);

        if (!amountInPaise) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid payment amount in rupees."
            });
        }

        const parsedPaymentDate = parseDate(paymentDate);

        if (!parsedPaymentDate) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid payment date."
            });
        }

        if (
            notes !== undefined &&
            (typeof notes !== "string" || notes.length > 300)
        ) {
            return res.status(400).json({
                success: false,
                message: "Notes cannot exceed 300 characters."
            });
        }

        const bill = await Bill.findOne({
            _id: billId,
            userId
        });

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found."
            });
        }

        if (bill.status === "cancelled") {
            return res.status(400).json({
                success: false,
                message: "Cannot add payments to a cancelled bill."
            });
        }

        const currentPaidAmount = bill.paidAmount || 0;
        const balanceDue = bill.amount - currentPaidAmount;

        if (balanceDue <= 0) {
            return res.status(400).json({
                success: false,
                message: "This bill is already fully paid."
            });
        }

        if (amountInPaise > balanceDue) {
            return res.status(400).json({
                success: false,
                message: "Payment cannot exceed the remaining balance."
            });
        }

        if (transactionId !== undefined && transactionId !== null) {
            if (!mongoose.isValidObjectId(transactionId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid transaction ID."
                });
            }

            const transaction = await Transaction.findOne({
                _id: transactionId,
                userId,
                type: "expense"
            });

            if (!transaction) {
                return res.status(400).json({
                    success: false,
                    message: "Linked transaction must be your own expense transaction."
                });
            }

            const alreadyLinked = await BillPayment.exists({
                transactionId
            });

            if (alreadyLinked) {
                return res.status(409).json({
                    success: false,
                    message: "This transaction is already linked to a bill payment."
                });
            }
        }

        // Create payment history record.
        const payment = await BillPayment.create({
            userId,
            billId: bill._id,
            amount: amountInPaise,
            paymentDate: parsedPaymentDate,
            transactionId: transactionId || null,
            notes: notes ? notes.trim() : ""
        });

        try {
            bill.paidAmount = currentPaidAmount + amountInPaise;

            if (bill.paidAmount === bill.amount) {
                bill.paidDate = parsedPaymentDate;
            }

            await bill.save();
        } catch (saveError) {
            // Roll back the payment record if bill update fails.
            await BillPayment.deleteOne({
                _id: payment._id,
                userId
            });

            throw saveError;
        }

        return res.status(201).json({
            success: true,
            message: "Bill payment recorded successfully.",
            payment,
            bill
        });
    } catch (error) {
        console.error("Add Bill Payment Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This transaction is already linked to a bill payment."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to record bill payment."
        });
    }
};

// GET BILL PAYMENT HISTORY
const getBillPayments = async (req, res) => {
    try {
        const { id: billId } = req.params;
        const userId = req.user.userId;

        if (!mongoose.isValidObjectId(billId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bill ID."
            });
        }

        const bill = await Bill.findOne({
            _id: billId,
            userId
        });

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found."
            });
        }

        const payments = await BillPayment.find({
            billId,
            userId
        })
            .populate("transactionId", "title amount transactionDate")
            .sort({ paymentDate: -1, createdAt: -1 });

        const totalPaid = payments.reduce(
            (total, payment) => total + payment.amount,
            0
        );

        return res.status(200).json({
            success: true,
            count: payments.length,
            totalPaid,
            payments
        });
    } catch (error) {
        console.error("Get Bill Payments Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve payment history."
        });
    }
};

// DELETE BILL PAYMENT
const deleteBillPayment = async (req, res) => {
    try {
        const { id: billId, paymentId } = req.params;
        const userId = req.user.userId;

        if (
            !mongoose.isValidObjectId(billId) ||
            !mongoose.isValidObjectId(paymentId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid bill or payment ID."
            });
        }

        const bill = await Bill.findOne({
            _id: billId,
            userId
        });

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found."
            });
        }

        const payment = await BillPayment.findOne({
            _id: paymentId,
            billId,
            userId
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "Bill payment not found."
            });
        }

        const previousPaidAmount = bill.paidAmount || 0;

        if (payment.amount > previousPaidAmount) {
            return res.status(409).json({
                success: false,
                message: "Bill payment data is inconsistent. Please review this bill."
            });
        }

        bill.paidAmount = previousPaidAmount - payment.amount;

        if (bill.paidAmount < bill.amount) {
            bill.paidDate = null;
        }

        await bill.save();

        try {
            await BillPayment.deleteOne({
                _id: payment._id,
                billId,
                userId
            });
        } catch (deleteError) {
            // Restore the original bill total if deletion fails.
            bill.paidAmount = previousPaidAmount;
            await bill.save();

            throw deleteError;
        }

        return res.status(200).json({
            success: true,
            message: "Bill payment deleted successfully.",
            bill
        });
    } catch (error) {
        console.error("Delete Bill Payment Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete bill payment."
        });
    }
};

module.exports = {
    addBillPayment,
    getBillPayments,
    deleteBillPayment
};