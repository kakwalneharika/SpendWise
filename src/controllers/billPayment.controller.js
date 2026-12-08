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
    let payment = null;
    let billUpdated = false;

    try {
        const { id: billId } = req.params;
        const userId = req.user.userId;

        const { amount, paymentDate, transactionId, notes } = req.body || {};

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
        const newPaidAmount = currentPaidAmount + amountInPaise;

        if (newPaidAmount > bill.amount) {
            return res.status(400).json({
                success: false,
                message: "Payment cannot exceed the remaining balance."
            });
        }

        let linkedTransactionId = null;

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

            linkedTransactionId = transaction._id;
        }

        // Create payment history before changing the bill balance.
        payment = await BillPayment.create({
            userId,
            billId: bill._id,
            amount: amountInPaise,
            paymentDate: parsedPaymentDate,
            transactionId: linkedTransactionId,
            notes: notes ? notes.trim() : ""
        });

        const updatedBill = await Bill.findOneAndUpdate(
            {
                _id: bill._id,
                userId,
                amount: bill.amount,
                paidAmount: currentPaidAmount,
                status: { $ne: "cancelled" }
            },
            {
                $set: {
                    paidAmount: newPaidAmount,
                    balanceDue: bill.amount - newPaidAmount,
                    status: newPaidAmount === bill.amount ? "paid" : "partial",
                    paidDate: newPaidAmount === bill.amount
                        ? parsedPaymentDate
                        : null
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedBill) {
            await BillPayment.deleteOne({
                _id: payment._id,
                userId
            });

            payment = null;

            return res.status(409).json({
                success: false,
                message: "The bill was changed by another request. Please refresh and try again."
            });
        }

        billUpdated = true;

        return res.status(201).json({
            success: true,
            message: "Bill payment recorded successfully.",
            payment,
            bill: updatedBill
        });
    } catch (error) {
        console.error("Add Bill Payment Error:", error);

        // Remove an uncommitted payment record.
        if (payment && !billUpdated) {
            try {
                await BillPayment.deleteOne({
                    _id: payment._id,
                    userId: req.user.userId
                });
            } catch (rollbackError) {
                console.error("Payment Rollback Error:", rollbackError);
            }
        }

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
    let bill = null;
    let payment = null;
    let updatedBill = null;
    let billUpdated = false;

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

        bill = await Bill.findOne({
            _id: billId,
            userId
        });

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found."
            });
        }

        payment = await BillPayment.findOne({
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

        if (
            !Number.isSafeInteger(previousPaidAmount) ||
            payment.amount > previousPaidAmount
        ) {
            return res.status(409).json({
                success: false,
                message: "Bill payment data is inconsistent. Please review this bill."
            });
        }

        const newPaidAmount = previousPaidAmount - payment.amount;
        const isCancelled = bill.status === "cancelled";

        updatedBill = await Bill.findOneAndUpdate(
            {
                _id: bill._id,
                userId,
                amount: bill.amount,
                paidAmount: previousPaidAmount,
                status: bill.status
            },
            {
                $set: {
                    paidAmount: newPaidAmount,
                    balanceDue: bill.amount - newPaidAmount,
                    status: isCancelled
                        ? "cancelled"
                        : newPaidAmount === 0
                            ? "unpaid"
                            : newPaidAmount === bill.amount
                                ? "paid"
                                : "partial",
                    paidDate:
                        isCancelled || newPaidAmount === bill.amount
                            ? bill.paidDate
                            : null
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedBill) {
            return res.status(409).json({
                success: false,
                message: "The bill was changed by another request. Please refresh and try again."
            });
        }

        billUpdated = true;

        const deleteResult = await BillPayment.deleteOne({
            _id: payment._id,
            billId,
            userId
        });

        if (deleteResult.deletedCount !== 1) {
            throw new Error("Payment record could not be deleted.");
        }

        return res.status(200).json({
            success: true,
            message: "Bill payment deleted successfully.",
            bill: updatedBill
        });
    } catch (error) {
        console.error("Delete Bill Payment Error:", error);

        // Attempt to restore the bill if payment deletion fails.
        if (billUpdated && bill && payment && updatedBill) {
            try {
                await Bill.findOneAndUpdate(
                    {
                        _id: bill._id,
                        userId: req.user.userId,
                        amount: updatedBill.amount,
                        paidAmount: updatedBill.paidAmount,
                        status: updatedBill.status
                    },
                    {
                        $set: {
                            paidAmount: bill.paidAmount || 0,
                            balanceDue: bill.balanceDue,
                            status: bill.status,
                            paidDate: bill.paidDate
                        }
                    },
                    {
                        runValidators: true
                    }
                );
            } catch (rollbackError) {
                console.error("Bill Rollback Error:", rollbackError);
            }
        }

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