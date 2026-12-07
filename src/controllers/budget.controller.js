const mongoose = require("mongoose");
const Budget = require("../models/budget.model");
const Transaction = require("../models/transaction.model");
const Category = require("../models/category.model");

const VALID_PERIODS = ["weekly", "monthly", "yearly", "custom"];

// Convert rupees into paise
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

// Validate date
const parseDate = (value) => {
    if (typeof value !== "string" || !value.trim()) {
        return null;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
};

// Validate budget dates
const validateBudgetDates = (startDate, endDate, period) => {
    if (!startDate || !endDate || startDate > endDate) {
        return false;
    }

    if (period === "custom" && startDate.getTime() === endDate.getTime()) {
        return true;
    }

    return true;
};

// Check category belongs to user and is an expense category
const validateCategory = async (categoryId, userId) => {
    if (categoryId === null || categoryId === undefined || categoryId === "") {
        return true;
    }

    if (!mongoose.isValidObjectId(categoryId)) {
        return false;
    }

    const category = await Category.findOne({
        _id: categoryId,
        type: "expense",
        $or: [
            { userId },
            { userId: null }
        ]
    });

    return Boolean(category);
};

// Calculate spending for a budget
const calculateBudgetSpending = async (budget) => {
    const filter = {
        userId: budget.userId,
        type: "expense",
        transactionDate: {
            $gte: budget.startDate,
            $lte: budget.endDate
        }
    };

    if (budget.categoryId) {
        filter.categoryId = budget.categoryId;
    }

    const result = await Transaction.aggregate([
        { $match: filter },
        {
            $group: {
                _id: null,
                totalSpent: { $sum: "$amount" }
            }
        }
    ]);

    const spent = result.length > 0 ? result[0].totalSpent : 0;

    return {
        spent,
        remaining: budget.amount - spent,
        percentageUsed: Number(
            ((spent / budget.amount) * 100).toFixed(2)
        )
    };
};

// CREATE BUDGET
const createBudget = async (req, res) => {
    try {
        const {
            name,
            categoryId,
            amount,
            period,
            startDate,
            endDate
        } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            amount === undefined ||
            !period ||
            !startDate ||
            !endDate
        ) {
            return res.status(400).json({
                success: false,
                message: "Name, amount, period, start date and end date are required."
            });
        }

        if (!VALID_PERIODS.includes(period)) {
            return res.status(400).json({
                success: false,
                message: "Invalid budget period."
            });
        }

        if (name.trim().length > 100) {
            return res.status(400).json({
                success: false,
                message: "Budget name cannot exceed 100 characters."
            });
        }

        const amountInPaise = convertToPaise(amount);

        if (amountInPaise === null) {
            return res.status(400).json({
                success: false,
                message: "Budget amount must be positive with up to two decimal places."
            });
        }

        const start = parseDate(startDate);
        const end = parseDate(endDate);

        if (!start || !end || !validateBudgetDates(start, end, period)) {
            return res.status(400).json({
                success: false,
                message: "Invalid budget date range."
            });
        }

        if (categoryId !== undefined && categoryId !== null && categoryId !== "") {
            const validCategory = await validateCategory(
                categoryId,
                req.user.userId
            );

            if (!validCategory) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid expense category."
                });
            }
        }

        const budget = await Budget.create({
            userId: req.user.userId,
            name: name.trim(),
            categoryId: categoryId || null,
            amount: amountInPaise,
            period,
            startDate: start,
            endDate: end
        });

        return res.status(201).json({
            success: true,
            message: "Budget created successfully.",
            budget
        });

    } catch (error) {
        console.error("Create Budget Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create budget."
        });
    }
};

// GET ALL BUDGETS
const getBudgets = async (req, res) => {
    try {
        const budgets = await Budget.find({
            userId: req.user.userId
        })
            .populate("categoryId", "name type icon")
            .sort({ startDate: -1 });

        const budgetsWithProgress = await Promise.all(
            budgets.map(async (budget) => {
                const progress = await calculateBudgetSpending(budget);

                return {
                    ...budget.toObject(),
                    progress
                };
            })
        );

        return res.status(200).json({
            success: true,
            count: budgets.length,
            budgets: budgetsWithProgress
        });

    } catch (error) {
        console.error("Get Budgets Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch budgets."
        });
    }
};

// GET BUDGET BY ID
const getBudgetById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid budget ID."
            });
        }

        const budget = await Budget.findOne({
            _id: id,
            userId: req.user.userId
        }).populate("categoryId", "name type icon");

        if (!budget) {
            return res.status(404).json({
                success: false,
                message: "Budget not found."
            });
        }

        const progress = await calculateBudgetSpending(budget);

        return res.status(200).json({
            success: true,
            budget,
            progress
        });

    } catch (error) {
        console.error("Get Budget Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch budget."
        });
    }
};

// UPDATE BUDGET
const updateBudget = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid budget ID."
            });
        }

        const budget = await Budget.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                message: "Budget not found."
            });
        }

        const {
            name,
            categoryId,
            amount,
            period,
            startDate,
            endDate
        } = req.body;

        const updates = {};

        if (name !== undefined) {
            if (
                typeof name !== "string" ||
                !name.trim() ||
                name.trim().length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid budget name."
                });
            }

            updates.name = name.trim();
        }

        if (amount !== undefined) {
            const amountInPaise = convertToPaise(amount);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Budget amount must be positive with up to two decimal places."
                });
            }

            updates.amount = amountInPaise;
        }

        if (period !== undefined) {
            if (!VALID_PERIODS.includes(period)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid budget period."
                });
            }

            updates.period = period;
        }

        if (categoryId !== undefined) {
            if (categoryId === null || categoryId === "") {
                updates.categoryId = null;
            } else {
                const validCategory = await validateCategory(
                    categoryId,
                    req.user.userId
                );

                if (!validCategory) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid expense category."
                    });
                }

                updates.categoryId = categoryId;
            }
        }

        if (startDate !== undefined) {
            const start = parseDate(startDate);

            if (!start) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid start date."
                });
            }

            updates.startDate = start;
        }

        if (endDate !== undefined) {
            const end = parseDate(endDate);

            if (!end) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid end date."
                });
            }

            updates.endDate = end;
        }

        const finalStartDate = updates.startDate || budget.startDate;
        const finalEndDate = updates.endDate || budget.endDate;

        if (finalStartDate > finalEndDate) {
            return res.status(400).json({
                success: false,
                message: "Start date cannot be after end date."
            });
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update."
            });
        }

        Object.assign(budget, updates);
        await budget.save();

        return res.status(200).json({
            success: true,
            message: "Budget updated successfully.",
            budget
        });

    } catch (error) {
        console.error("Update Budget Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update budget."
        });
    }
};

// DELETE BUDGET
const deleteBudget = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid budget ID."
            });
        }

        const budget = await Budget.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                message: "Budget not found."
            });
        }

        await budget.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Budget deleted successfully."
        });

    } catch (error) {
        console.error("Delete Budget Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete budget."
        });
    }
};

module.exports = {
    createBudget,
    getBudgets,
    getBudgetById,
    updateBudget,
    deleteBudget
};