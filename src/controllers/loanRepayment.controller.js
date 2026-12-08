const mongoose = require("mongoose");
const LoanRepayment = require("../models/loanRepayment.model");
const Loan = require("../models/loan.model");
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
    if (typeof value !== "string" || !value.trim()) {
        return null;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

// Validate linked transaction
const validateTransaction = async (
    transactionId,
    userId,
    direction
) => {
    if (transactionId === null || transactionId === "") {
        return { valid: true, transaction: null };
    }

    if (!mongoose.isValidObjectId(transactionId)) {
        return { valid: false };
    }

    const transaction = await Transaction.findOne({
        _id: transactionId,
        userId
    });

    if (!transaction) {
        return { valid: false };
    }

    const expectedType =
        direction === "borrowed" ? "expense" : "income";

    if (transaction.type !== expectedType) {
        return { valid: false };
    }

    return { valid: true, transaction };
};

// CREATE LOAN REPAYMENT
const createLoanRepayment = async (req, res) => {
    let balanceUpdated = false;
    let updatedLoan = null;
    let amountInPaise = null;
    let originalLoanStatus = null;

    try {
        const {
            loanId,
            amount,
            paymentDate,
            notes,
            transactionId
        } = req.body;

        if (!loanId || amount === undefined) {
            return res.status(400).json({
                success: false,
                message: "Loan ID and repayment amount are required."
            });
        }

        if (!mongoose.isValidObjectId(loanId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid loan ID."
            });
        }

        amountInPaise = convertToPaise(amount);

        if (amountInPaise === null) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid positive amount with up to two decimal places."
            });
        }

        const loan = await Loan.findOne({
            _id: loanId,
            userId: req.user.userId
        });

        if (!loan) {
            return res.status(404).json({
                success: false,
                message: "Loan not found."
            });
        }
	originalLoanStatus = loan.status;

        if (!["active", "overdue"].includes(loan.status)) {
            return res.status(400).json({
                success: false,
                message: "Repayments can only be added to active or overdue loans."
            });
        }

        if (amountInPaise > loan.outstandingAmount) {
            return res.status(400).json({
                success: false,
                message: "Repayment cannot exceed the outstanding amount."
            });
        }

        let parsedPaymentDate = new Date();

        if (paymentDate !== undefined) {
            parsedPaymentDate = parseDate(paymentDate);

            if (!parsedPaymentDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment date."
                });
            }
        }

        if (
            notes !== undefined &&
            (
                typeof notes !== "string" ||
                notes.length > 300
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Notes cannot exceed 300 characters."
            });
        }

        let linkedTransaction = null;

        if (transactionId !== undefined) {
            const result = await validateTransaction(
                transactionId,
                req.user.userId,
                loan.direction
            );

            if (!result.valid) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid transaction or transaction type for this loan."
                });
            }

            linkedTransaction = result.transaction;
        }

        // Atomically reserve the repayment amount on the loan document.
        const newOutstanding = loan.outstandingAmount - amountInPaise;

        updatedLoan = await Loan.findOneAndUpdate(
            {
                _id: loan._id,
                userId: req.user.userId,
                outstandingAmount: loan.outstandingAmount,
                status: { $in: ["active", "overdue"] }
            },
            {
                $set: {
                    outstandingAmount: newOutstanding,
                    status: newOutstanding === 0 ? "paid" : loan.status
                }
            },
            { returnDocument: "after", runValidators: true }
        );

        if (!updatedLoan) {
            return res.status(409).json({
                success: false,
                message: "The loan was changed by another request. Please refresh and try again."
            });
        }

        balanceUpdated = true;

        const repayment = await LoanRepayment.create({
            userId: req.user.userId,
            loanId: loan._id,
            amount: amountInPaise,
            paymentDate: parsedPaymentDate,
            ...(notes !== undefined ? { notes: notes.trim() } : {}),
            ...(linkedTransaction
                ? { transactionId: linkedTransaction._id }
                : {})
        });

        return res.status(201).json({
            success: true,
            message: "Loan repayment recorded successfully.",
            repayment,
            outstandingAmount: updatedLoan.outstandingAmount
        });
    } catch (error) {
        console.error("Create Loan Repayment Error:", error);

        // Roll back the loan balance if repayment creation failed.
        if (balanceUpdated && updatedLoan && amountInPaise !== null) {
            try {
                await Loan.updateOne(
                    {
                        _id: updatedLoan._id,
                        userId: req.user.userId,
                        outstandingAmount: updatedLoan.outstandingAmount
                    },
                    {
                        $inc: { outstandingAmount: amountInPaise },
                        $set: { status: originalLoanStatus }
                    }
                );
            } catch (rollbackError) {
                console.error(
                    "Create Repayment Rollback Error:",
                    rollbackError
                );
            }
        }

        return res.status(500).json({
            success: false,
            message: "Failed to record loan repayment. Check the loan balance before retrying."
        });
    }
};

// GET ALL LOAN REPAYMENTS
const getLoanRepayments = async (req, res) => {
    try {
        const filter = {
            userId: req.user.userId
        };

        if (req.query.loanId) {
            if (!mongoose.isValidObjectId(req.query.loanId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid loan ID."
                });
            }

            filter.loanId = req.query.loanId;
        }

        const repayments = await LoanRepayment.find(filter)
            .populate(
                "loanId",
                "direction personOrInstitution principalAmount outstandingAmount"
            )
            .populate(
                "transactionId",
                "type title amount transactionDate"
            )
            .sort({ paymentDate: -1, _id: -1 });

        const totalAmount = repayments.reduce(
            (sum, repayment) => sum + repayment.amount,
            0
        );

        return res.status(200).json({
            success: true,
            count: repayments.length,
            totalAmount,
            repayments
        });
    } catch (error) {
        console.error("Get Loan Repayments Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch loan repayments."
        });
    }
};

// GET SINGLE LOAN REPAYMENT
const getLoanRepaymentById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid repayment ID."
            });
        }

        const repayment = await LoanRepayment.findOne({
            _id: id,
            userId: req.user.userId
        })
            .populate(
                "loanId",
                "direction personOrInstitution principalAmount outstandingAmount"
            )
            .populate(
                "transactionId",
                "type title amount transactionDate"
            );

        if (!repayment) {
            return res.status(404).json({
                success: false,
                message: "Loan repayment not found."
            });
        }

        return res.status(200).json({
            success: true,
            repayment
        });
    } catch (error) {
        console.error("Get Loan Repayment Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch loan repayment."
        });
    }
};

// UPDATE LOAN REPAYMENT
const updateLoanRepayment = async (req, res) => {
    let balanceChanged = false;
    let updatedLoan = null;
    let oldOutstanding = null;
    let oldStatus = null;
    let oldAmount = null;
    let newAmount = null;

    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid repayment ID."
            });
        }

        const repayment = await LoanRepayment.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!repayment) {
            return res.status(404).json({
                success: false,
                message: "Loan repayment not found."
            });
        }

        const loan = await Loan.findOne({
            _id: repayment.loanId,
            userId: req.user.userId
        });

        if (!loan) {
            return res.status(404).json({
                success: false,
                message: "Associated loan not found."
            });
        }

        const {
            amount,
            paymentDate,
            notes,
            transactionId
        } = req.body;

        if (
            amount === undefined &&
            paymentDate === undefined &&
            notes === undefined &&
            transactionId === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update."
            });
        }

        oldAmount = repayment.amount;
        newAmount = oldAmount;

        if (amount !== undefined) {
            const amountInPaise = convertToPaise(amount);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid positive repayment amount."
                });
            }

            newAmount = amountInPaise;
        }

        const availableAmount =
            loan.outstandingAmount + oldAmount;

        if (newAmount > availableAmount) {
            return res.status(400).json({
                success: false,
                message: "Repayment cannot exceed the available outstanding amount."
            });
        }

        if (paymentDate !== undefined) {
            const parsedDate = parseDate(paymentDate);

            if (!parsedDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment date."
                });
            }

            repayment.paymentDate = parsedDate;
        }

        if (notes !== undefined) {
            if (
                typeof notes !== "string" ||
                notes.length > 300
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Notes cannot exceed 300 characters."
                });
            }

            repayment.notes = notes.trim();
        }

        if (transactionId !== undefined) {
            const result = await validateTransaction(
                transactionId,
                req.user.userId,
                loan.direction
            );

            if (!result.valid) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid transaction or transaction type for this loan."
                });
            }

            repayment.transactionId = result.transaction
                ? result.transaction._id
                : undefined;
        }

        oldOutstanding = loan.outstandingAmount;
        oldStatus = loan.status;

        const newOutstanding = availableAmount - newAmount;
        const newStatus =
            newOutstanding === 0
                ? "paid"
                : oldStatus === "paid"
                    ? "active"
                    : oldStatus;

        // Only change the balance if the repayment amount changed.
        if (newAmount !== oldAmount) {
            updatedLoan = await Loan.findOneAndUpdate(
                {
                    _id: loan._id,
                    userId: req.user.userId,
                    outstandingAmount: oldOutstanding
                },
                {
                    $set: {
                        outstandingAmount: newOutstanding,
                        status: newStatus
                    }
                },
                { returnDocument: "after", runValidators: true }
            );

            if (!updatedLoan) {
                return res.status(409).json({
                    success: false,
                    message: "The loan was changed by another request. Please refresh and try again."
                });
            }

            balanceChanged = true;
        }

        repayment.amount = newAmount;

        // Compare the old amount to avoid overwriting a concurrent edit.
        const repaymentUpdate = await LoanRepayment.updateOne(
            {
                _id: repayment._id,
                userId: req.user.userId,
                amount: oldAmount
            },
            {
                $set: {
                    amount: repayment.amount,
                    paymentDate: repayment.paymentDate,
                    notes: repayment.notes,
                    transactionId: repayment.transactionId
                }
            },
            { runValidators: true }
        );

        if (repaymentUpdate.matchedCount !== 1) {
            throw new Error(
                "Repayment changed during update. Balance rollback required."
            );
        }

        const updatedRepayment = await LoanRepayment.findOne({
            _id: repayment._id,
            userId: req.user.userId
        });

        return res.status(200).json({
            success: true,
            message: "Loan repayment updated successfully.",
            repayment: updatedRepayment,
            outstandingAmount: newOutstanding
        });
    } catch (error) {
        console.error("Update Loan Repayment Error:", error);

        // Restore the previous loan balance if repayment update failed.
        if (
            balanceChanged &&
            updatedLoan &&
            oldOutstanding !== null
        ) {
            try {
                await Loan.updateOne(
                    {
                        _id: updatedLoan._id,
                        userId: req.user.userId,
                        outstandingAmount: updatedLoan.outstandingAmount
                    },
                    {
                        $set: {
                            outstandingAmount: oldOutstanding,
                            status: oldStatus
                        }
                    }
                );
            } catch (rollbackError) {
                console.error(
                    "Update Repayment Rollback Error:",
                    rollbackError
                );
            }
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update loan repayment. Check the loan balance before retrying."
        });
    }
};

// DELETE LOAN REPAYMENT
const deleteLoanRepayment = async (req, res) => {
    let deletedRepayment = null;
    let updatedLoan = null;
    let originalOutstanding = null;
    let originalStatus = null;

    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid repayment ID."
            });
        }

        const repayment = await LoanRepayment.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!repayment) {
            return res.status(404).json({
                success: false,
                message: "Loan repayment not found."
            });
        }

        const loan = await Loan.findOne({
            _id: repayment.loanId,
            userId: req.user.userId
        });

        if (!loan) {
            return res.status(404).json({
                success: false,
                message: "Associated loan not found."
            });
        }

        originalOutstanding = loan.outstandingAmount;
        originalStatus = loan.status;

        // Delete only if the repayment still has the amount we read.
        deletedRepayment = await LoanRepayment.findOneAndDelete({
            _id: repayment._id,
            userId: req.user.userId,
            amount: repayment.amount
        });

        if (!deletedRepayment) {
            return res.status(409).json({
                success: false,
                message: "Repayment was changed by another request. Please refresh and try again."
            });
        }

        const restoredOutstanding =
            originalOutstanding + deletedRepayment.amount;

        updatedLoan = await Loan.findOneAndUpdate(
            {
                _id: loan._id,
                userId: req.user.userId,
                outstandingAmount: originalOutstanding
            },
            {
                $set: {
                    outstandingAmount: restoredOutstanding,
                    status:
                        originalStatus === "paid"
                            ? "active"
                            : originalStatus
                }
            },
            { returnDocument: "after", runValidators: true }
        );

        if (!updatedLoan) {
            throw new Error(
                "Loan balance changed while deleting repayment."
            );
        }

        return res.status(200).json({
            success: true,
            message: "Loan repayment deleted and outstanding balance restored.",
            outstandingAmount: updatedLoan.outstandingAmount
        });
    } catch (error) {
        console.error("Delete Loan Repayment Error:", error);

        // If the repayment was deleted but the loan update failed,
        // recreate the repayment record.
        if (deletedRepayment && !updatedLoan) {
            try {
                await LoanRepayment.create({
                    _id: deletedRepayment._id,
                    userId: deletedRepayment.userId,
                    loanId: deletedRepayment.loanId,
                    amount: deletedRepayment.amount,
                    paymentDate: deletedRepayment.paymentDate,
                    notes: deletedRepayment.notes,
                    transactionId: deletedRepayment.transactionId,
                    createdAt: deletedRepayment.createdAt,
                    updatedAt: deletedRepayment.updatedAt
                });
            } catch (rollbackError) {
                console.error(
                    "Delete Repayment Rollback Error:",
                    rollbackError
                );
            }
        }
        return res.status(500).json({
            success: false,
            message: "Failed to delete loan repayment. Check the repayment record and loan balance before retrying."
        });
    }
};

module.exports = {
    createLoanRepayment,
    getLoanRepayments,
    getLoanRepaymentById,
    updateLoanRepayment,
    deleteLoanRepayment
};