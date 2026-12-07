const mongoose = require("mongoose");

const Bill = require("../models/bill.model");
const BillPayment = require("../models/billPayment.model");
const Transaction = require("../models/transaction.model");

const VALID_STATUSES = ["unpaid", "partial", "paid", "cancelled"];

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
    if (typeof value !== "string" || !value.trim()) {
        return null;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
};

const validateTransaction = async (transactionId, userId) => {
    if (!mongoose.isValidObjectId(transactionId)) {
        return false;
    }

    const transaction = await Transaction.findOne({
        _id: transactionId,
        userId,
        type: "expense"
    });

    return Boolean(transaction);
};

// CREATE BILL
const createBill = async (req, res) => {
    try {
        const {
            title,
            amount,
            dueDate,
            reminderEnabled,
            transactionId
        } = req.body || {};

        if (
            typeof title !== "string" ||
            title.trim().length < 2 ||
            title.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Bill title must contain 2 to 100 characters."
            });
        }

        const amountInPaise = convertToPaise(amount);

        if (!amountInPaise) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid bill amount in rupees."
            });
        }

        const parsedDueDate = parseDate(dueDate);

        if (!parsedDueDate) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid due date."
            });
        }

        if (
            reminderEnabled !== undefined &&
            typeof reminderEnabled !== "boolean"
        ) {
            return res.status(400).json({
                success: false,
                message: "reminderEnabled must be true or false."
            });
        }

        if (transactionId !== undefined && transactionId !== null) {
            const valid = await validateTransaction(
                transactionId,
                req.user.userId
            );

            if (!valid) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid expense transaction."
                });
            }
        }

        const bill = await Bill.create({
            userId: req.user.userId,
            title: title.trim(),
            amount: amountInPaise,
            paidAmount: 0,
            dueDate: parsedDueDate,
            reminderEnabled:
                reminderEnabled === undefined ? true : reminderEnabled,
            transactionId: transactionId || null
        });

        return res.status(201).json({
            success: true,
            message: "Bill created successfully.",
            bill
        });
    } catch (error) {
        console.error("Create Bill Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create bill."
        });
    }
};

// GET ALL BILLS
const getBills = async (req, res) => {
    try {
        const filter = {
            userId: req.user.userId
        };

        if (req.query.status) {
            if (!VALID_STATUSES.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid bill status."
                });
            }

            filter.status = req.query.status;
        }

        const bills = await Bill.find(filter)
            .populate("transactionId", "title amount transactionDate")
            .sort({ dueDate: 1, createdAt: -1 })
            .lean();

        const formattedBills = bills.map((bill) => {
            const paidAmount = bill.paidAmount || 0;

            return {
                ...bill,
                paidAmount,
                balanceDue: bill.amount - paidAmount
            };
        });

        const summary = {
            totalBills: formattedBills.length,
            totalAmount: formattedBills.reduce(
                (sum, bill) => sum + bill.amount,
                0
            ),
            totalPaid: formattedBills.reduce(
                (sum, bill) => sum + bill.paidAmount,
                0
            ),
            totalBalance: formattedBills.reduce(
                (sum, bill) => sum + bill.balanceDue,
                0
            )
        };

        return res.status(200).json({
            success: true,
            count: formattedBills.length,
            summary,
            bills: formattedBills
        });
    } catch (error) {
        console.error("Get Bills Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve bills."
        });
    }
};

// GET SINGLE BILL
const getBillById = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bill ID."
            });
        }

        const bill = await Bill.findOne({
            _id: req.params.id,
            userId: req.user.userId
        }).populate("transactionId", "title amount transactionDate");

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found."
            });
        }

        return res.status(200).json({
            success: true,
            bill
        });
    } catch (error) {
        console.error("Get Bill Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve bill."
        });
    }
};

// UPDATE BILL
const updateBill = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bill ID."
            });
        }

        const bill = await Bill.findOne({
            _id: req.params.id,
            userId: req.user.userId
        });

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found."
            });
        }

        const {
            title,
            amount,
            dueDate,
            status,
            reminderEnabled,
            transactionId
        } = req.body || {};

        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                title.trim().length < 2 ||
                title.trim().length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Bill title must contain 2 to 100 characters."
                });
            }

            bill.title = title.trim();
        }

        if (amount !== undefined) {
            const amountInPaise = convertToPaise(amount);

            if (!amountInPaise || amountInPaise < bill.paidAmount) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid amount that is not less than the amount already paid."
                });
            }

            bill.amount = amountInPaise;
        }

        if (dueDate !== undefined) {
            const parsedDueDate = parseDate(dueDate);

            if (!parsedDueDate) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid due date."
                });
            }

            bill.dueDate = parsedDueDate;
        }

        if (reminderEnabled !== undefined) {
            if (typeof reminderEnabled !== "boolean") {
                return res.status(400).json({
                    success: false,
                    message: "reminderEnabled must be true or false."
                });
            }

            bill.reminderEnabled = reminderEnabled;
        }

        if (transactionId !== undefined) {
            if (transactionId === null || transactionId === "") {
                bill.transactionId = null;
            } else {
                const valid = await validateTransaction(
                    transactionId,
                    req.user.userId
                );

                if (!valid) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid expense transaction."
                    });
                }

                bill.transactionId = transactionId;
            }
        }

        if (status !== undefined) {
            if (!VALID_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid bill status."
                });
            }

            if (status !== "cancelled") {
                return res.status(400).json({
                    success: false,
                    message: "Payment status is managed automatically through bill payments."
                });
            }

            bill.status = "cancelled";
        }

        await bill.save();

        return res.status(200).json({
            success: true,
            message: "Bill updated successfully.",
            bill
        });
    } catch (error) {
        console.error("Update Bill Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update bill."
        });
    }
};

// DELETE BILL
const deleteBill = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid bill ID."
            });
        }

        const bill = await Bill.findOne({
            _id: req.params.id,
            userId: req.user.userId
        });

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found."
            });
        }

        const hasPayments = await BillPayment.exists({
            billId: bill._id,
            userId: req.user.userId
        });

        if (hasPayments) {
            return res.status(400).json({
                success: false,
                message: "Delete payment records before deleting this bill."
            });
        }

        await Bill.deleteOne({
            _id: bill._id,
            userId: req.user.userId
        });

        return res.status(200).json({
            success: true,
            message: "Bill deleted successfully."
        });
    } catch (error) {
        console.error("Delete Bill Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete bill."
        });
    }
};

module.exports = {
    createBill,
    getBills,
    getBillById,
    updateBill,
    deleteBill
};