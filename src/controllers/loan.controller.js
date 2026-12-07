const mongoose = require("mongoose");
const Loan = require("../models/loan.model");
const LoanRepayment = require("../models/loanRepayment.model");

const VALID_DIRECTIONS = ["borrowed", "lent"];
const VALID_STATUSES = ["active", "paid", "overdue", "cancelled"];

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

const convertNonNegativeToPaise = (amount) => {
    if (
        typeof amount !== "number" ||
        !Number.isFinite(amount) ||
        amount < 0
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

// CREATE LOAN
const createLoan = async (req, res) => {
    try {
        const {
            direction,
            personOrInstitution,
            principalAmount,
            outstandingAmount,
            interestRate,
            startDate,
            dueDate
        } = req.body;

        if (
            !direction ||
            !personOrInstitution ||
            principalAmount === undefined ||
            outstandingAmount === undefined ||
            !startDate
        ) {
            return res.status(400).json({
                success: false,
                message: "Direction, person or institution, principal amount, outstanding amount and start date are required."
            });
        }

        if (!VALID_DIRECTIONS.includes(direction)) {
            return res.status(400).json({
                success: false,
                message: "Direction must be borrowed or lent."
            });
        }

        if (
            typeof personOrInstitution !== "string" ||
            personOrInstitution.trim().length < 2 ||
            personOrInstitution.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Person or institution name must contain 2 to 100 characters."
            });
        }

        const principalInPaise = convertToPaise(principalAmount);
        const outstandingInPaise =
            convertNonNegativeToPaise(outstandingAmount);

        if (
            principalInPaise === null ||
            outstandingInPaise === null
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter valid principal and outstanding amounts with up to two decimal places."
            });
        }

        if (outstandingInPaise > principalInPaise) {
            return res.status(400).json({
                success: false,
                message: "Outstanding amount cannot exceed principal amount."
            });
        }

        if (
            interestRate !== undefined &&
            (
                typeof interestRate !== "number" ||
                !Number.isFinite(interestRate) ||
                interestRate < 0 ||
                interestRate > 100
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Interest rate must be between 0 and 100."
            });
        }

        const parsedStartDate = parseDate(startDate);
        const parsedDueDate =
            dueDate !== undefined && dueDate !== null && dueDate !== ""
                ? parseDate(dueDate)
                : undefined;

        if (!parsedStartDate || parsedDueDate === null) {
            return res.status(400).json({
                success: false,
                message: "Invalid loan date."
            });
        }

        if (parsedDueDate && parsedDueDate < parsedStartDate) {
            return res.status(400).json({
                success: false,
                message: "Due date cannot be before start date."
            });
        }

        const loan = await Loan.create({
            userId: req.user.userId,
            direction,
            personOrInstitution: personOrInstitution.trim(),
            principalAmount: principalInPaise,
            outstandingAmount: outstandingInPaise,
            ...(interestRate !== undefined ? { interestRate } : {}),
            startDate: parsedStartDate,
            ...(parsedDueDate ? { dueDate: parsedDueDate } : {}),
            status: outstandingInPaise === 0 ? "paid" : "active"
        });

        return res.status(201).json({
            success: true,
            message: "Loan created successfully.",
            loan
        });
    } catch (error) {
        console.error("Create Loan Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create loan."
        });
    }
};

// GET ALL LOANS
const getLoans = async (req, res) => {
    try {
        const filter = { userId: req.user.userId };

        if (req.query.direction) {
            if (!VALID_DIRECTIONS.includes(req.query.direction)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid loan direction."
                });
            }

            filter.direction = req.query.direction;
        }

        if (req.query.status) {
            if (!VALID_STATUSES.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid loan status."
                });
            }

            filter.status = req.query.status;
        }

        const loans = await Loan.find(filter).sort({ dueDate: 1 });

        const summary = {
            borrowed: 0,
            lent: 0
        };

        loans.forEach((loan) => {
            if (loan.status !== "cancelled") {
                summary[loan.direction] += loan.outstandingAmount;
            }
        });

        return res.status(200).json({
            success: true,
            count: loans.length,
            summary,
            loans
        });
    } catch (error) {
        console.error("Get Loans Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch loans."
        });
    }
};

// GET SINGLE LOAN
const getLoanById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid loan ID."
            });
        }

        const loan = await Loan.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!loan) {
            return res.status(404).json({
                success: false,
                message: "Loan not found."
            });
        }

        return res.status(200).json({
            success: true,
            loan
        });
    } catch (error) {
        console.error("Get Loan Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch loan."
        });
    }
};

// UPDATE LOAN
const updateLoan = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid loan ID."
            });
        }

        const loan = await Loan.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!loan) {
            return res.status(404).json({
                success: false,
                message: "Loan not found."
            });
        }

        if (
            !req.body ||
            Object.keys(req.body).length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update."
            });
        }

        const {
            direction,
            personOrInstitution,
            principalAmount,
            outstandingAmount,
            interestRate,
            startDate,
            dueDate,
            status
        } = req.body;

        const hasFinancialChanges =
            direction !== undefined ||
            principalAmount !== undefined ||
            outstandingAmount !== undefined ||
            status !== undefined;

        const repaymentCount = hasFinancialChanges
            ? await LoanRepayment.countDocuments({
                loanId: loan._id,
                userId: req.user.userId
            })
            : 0;

        if (repaymentCount > 0 && hasFinancialChanges) {
            return res.status(400).json({
                success: false,
                message: "Financial details cannot be changed while repayment records exist. Edit or delete the repayment records first."
            });
        }

        if (direction !== undefined) {
            if (!VALID_DIRECTIONS.includes(direction)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid loan direction."
                });
            }

            loan.direction = direction;
        }

        if (personOrInstitution !== undefined) {
            if (
                typeof personOrInstitution !== "string" ||
                personOrInstitution.trim().length < 2 ||
                personOrInstitution.trim().length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid person or institution name."
                });
            }

            loan.personOrInstitution = personOrInstitution.trim();
        }

        if (principalAmount !== undefined) {
            const amountInPaise = convertToPaise(principalAmount);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid principal amount."
                });
            }

            loan.principalAmount = amountInPaise;
        }

        if (outstandingAmount !== undefined) {
            const amountInPaise =
                convertNonNegativeToPaise(outstandingAmount);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid outstanding amount."
                });
            }

            loan.outstandingAmount = amountInPaise;
        }

        if (loan.outstandingAmount > loan.principalAmount) {
            return res.status(400).json({
                success: false,
                message: "Outstanding amount cannot exceed principal amount."
            });
        }

        if (interestRate !== undefined) {
            if (
                typeof interestRate !== "number" ||
                !Number.isFinite(interestRate) ||
                interestRate < 0 ||
                interestRate > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Interest rate must be between 0 and 100."
                });
            }

            loan.interestRate = interestRate;
        }

        if (startDate !== undefined) {
            const parsedStartDate = parseDate(startDate);

            if (!parsedStartDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid start date."
                });
            }

            loan.startDate = parsedStartDate;
        }

        if (dueDate !== undefined) {
            if (dueDate === null || dueDate === "") {
                loan.dueDate = undefined;
            } else {
                const parsedDueDate = parseDate(dueDate);

                if (!parsedDueDate) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid due date."
                    });
                }

                loan.dueDate = parsedDueDate;
            }
        }

        if (loan.dueDate && loan.dueDate < loan.startDate) {
            return res.status(400).json({
                success: false,
                message: "Due date cannot be before start date."
            });
        }

        if (status !== undefined) {
            if (!VALID_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid loan status."
                });
            }

            loan.status = status;
        } else if (loan.outstandingAmount === 0) {
            loan.status = "paid";
        } else if (loan.status === "paid") {
            loan.status = "active";
        }

        if (
            loan.status === "paid" &&
            loan.outstandingAmount !== 0
        ) {
            return res.status(400).json({
                success: false,
                message: "A loan can only be marked paid when its outstanding amount is zero."
            });
        }

        if (
            loan.status !== "paid" &&
            loan.outstandingAmount === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "A loan with zero outstanding amount must have paid status."
            });
        }

        await loan.save();

        return res.status(200).json({
            success: true,
            message: "Loan updated successfully.",
            loan
        });
    } catch (error) {
        console.error("Update Loan Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update loan."
        });
    }
};

// DELETE LOAN
const deleteLoan = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid loan ID."
            });
        }

        const repaymentCount = await LoanRepayment.countDocuments({
            loanId: id,
            userId: req.user.userId
        });

        if (repaymentCount > 0) {
            return res.status(400).json({
                success: false,
                message: "This loan cannot be deleted because repayment records exist. Delete its repayment records first."
            });
        }

        const loan = await Loan.findOneAndDelete({
            _id: id,
            userId: req.user.userId
        });

        if (!loan) {
            return res.status(404).json({
                success: false,
                message: "Loan not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Loan deleted successfully."
        });
    } catch (error) {
        console.error("Delete Loan Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete loan."
        });
    }
};

module.exports = {
    createLoan,
    getLoans,
    getLoanById,
    updateLoan,
    deleteLoan
};