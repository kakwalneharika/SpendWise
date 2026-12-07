const mongoose = require("mongoose");
const SavingsGoal = require("../models/savingsGoal.model");
const SavingsContribution = require("../models/savingsContribution.model");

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

// Validate optional date
const parseOptionalDate = (value) => {
    if (value === null || value === "") {
        return null;
    }

    if (typeof value !== "string") {
        return undefined;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? undefined : date;
};

// Calculate savings goal progress
const calculateGoalProgress = async (goal) => {
    const result = await SavingsContribution.aggregate([
        {
            $match: {
                userId: goal.userId,
                goalId: goal._id
            }
        },
        {
            $group: {
                _id: null,
                totalSaved: { $sum: "$amount" }
            }
        }
    ]);

    const totalSaved = result.length ? result[0].totalSaved : 0;

    return {
        totalSaved,
        remainingAmount: Math.max(goal.targetAmount - totalSaved, 0),
        percentageCompleted: Number(
            ((totalSaved / goal.targetAmount) * 100).toFixed(2)
        ),
        isCompleted: totalSaved >= goal.targetAmount
    };
};

// CREATE SAVINGS GOAL
const createSavingsGoal = async (req, res) => {
    try {
        const { title, targetAmount, targetDate, description } = req.body;

        if (
            typeof title !== "string" ||
            !title.trim() ||
            targetAmount === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Title and target amount are required."
            });
        }

        if (title.trim().length > 100) {
            return res.status(400).json({
                success: false,
                message: "Title cannot exceed 100 characters."
            });
        }

        const amountInPaise = convertToPaise(targetAmount);

        if (amountInPaise === null) {
            return res.status(400).json({
                success: false,
                message: "Target amount must be positive with up to two decimal places."
            });
        }

        if (
            description !== undefined &&
            (typeof description !== "string" || description.length > 500)
        ) {
            return res.status(400).json({
                success: false,
                message: "Description cannot exceed 500 characters."
            });
        }

        let parsedTargetDate;

        if (targetDate !== undefined) {
            parsedTargetDate = parseOptionalDate(targetDate);

            if (parsedTargetDate === undefined) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid target date."
                });
            }
        }

        const goal = await SavingsGoal.create({
            userId: req.user.userId,
            title: title.trim(),
            targetAmount: amountInPaise,
            ...(parsedTargetDate ? { targetDate: parsedTargetDate } : {}),
            ...(description !== undefined
                ? { description: description.trim() }
                : {})
        });

        return res.status(201).json({
            success: true,
            message: "Savings goal created successfully.",
            goal
        });

    } catch (error) {
        console.error("Create Savings Goal Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create savings goal."
        });
    }
};

// GET ALL SAVINGS GOALS
const getSavingsGoals = async (req, res) => {
    try {
        const goals = await SavingsGoal.find({
            userId: req.user.userId
        }).sort({ createdAt: -1 });

        const goalsWithProgress = await Promise.all(
            goals.map(async (goal) => {
                const progress = await calculateGoalProgress(goal);

                return {
                    ...goal.toObject(),
                    progress
                };
            })
        );

        return res.status(200).json({
            success: true,
            count: goals.length,
            goals: goalsWithProgress
        });

    } catch (error) {
        console.error("Get Savings Goals Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch savings goals."
        });
    }
};

// GET SINGLE SAVINGS GOAL
const getSavingsGoalById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid savings goal ID."
            });
        }

        const goal = await SavingsGoal.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Savings goal not found."
            });
        }

        const progress = await calculateGoalProgress(goal);

        return res.status(200).json({
            success: true,
            goal,
            progress
        });

    } catch (error) {
        console.error("Get Savings Goal Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch savings goal."
        });
    }
};

// UPDATE SAVINGS GOAL
const updateSavingsGoal = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid savings goal ID."
            });
        }

        const goal = await SavingsGoal.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Savings goal not found."
            });
        }

        const { title, targetAmount, targetDate, description, status } = req.body;

        const updates = {};

        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                !title.trim() ||
                title.trim().length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid savings goal title."
                });
            }

            updates.title = title.trim();
        }

        if (targetAmount !== undefined) {
            const amountInPaise = convertToPaise(targetAmount);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Target amount must be positive with up to two decimal places."
                });
            }

            updates.targetAmount = amountInPaise;
        }

        if (targetDate !== undefined) {
            const parsedDate = parseOptionalDate(targetDate);

            if (parsedDate === undefined) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid target date."
                });
            }

            updates.targetDate = parsedDate;
        }

        if (description !== undefined) {
            if (
                typeof description !== "string" ||
                description.length > 500
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Description cannot exceed 500 characters."
                });
            }

            updates.description = description.trim();
        }

        if (status !== undefined) {
            if (!["active", "completed", "paused", "cancelled"].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid savings goal status."
                });
            }

            updates.status = status;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update."
            });
        }

        Object.assign(goal, updates);
        await goal.save();

        return res.status(200).json({
            success: true,
            message: "Savings goal updated successfully.",
            goal
        });

    } catch (error) {
        console.error("Update Savings Goal Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update savings goal."
        });
    }
};

// DELETE SAVINGS GOAL
const deleteSavingsGoal = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid savings goal ID."
            });
        }

        const goal = await SavingsGoal.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Savings goal not found."
            });
        }

        const contributions = await SavingsContribution.exists({
            userId: req.user.userId,
            goalId: goal._id
        });

        if (contributions) {
            return res.status(409).json({
                success: false,
                message: "This goal has contributions. Remove or reassign them before deleting the goal."
            });
        }

        await goal.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Savings goal deleted successfully."
        });

    } catch (error) {
        console.error("Delete Savings Goal Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete savings goal."
        });
    }
};

module.exports = {
    createSavingsGoal,
    getSavingsGoals,
    getSavingsGoalById,
    updateSavingsGoal,
    deleteSavingsGoal
};