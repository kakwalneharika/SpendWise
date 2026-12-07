const mongoose = require("mongoose");
const SavingsContribution = require("../models/savingsContribution.model");
const SavingsGoal = require("../models/savingsGoal.model");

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

// ADD CONTRIBUTION
const createContribution = async (req, res) => {
    try {
        const { goalId, amount, contributionDate, notes } = req.body;

        if (!goalId || amount === undefined) {
            return res.status(400).json({
                success: false,
                message: "Goal ID and amount are required."
            });
        }

        if (!mongoose.isValidObjectId(goalId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid savings goal ID."
            });
        }

        const amountInPaise = convertToPaise(amount);

        if (amountInPaise === null) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid positive amount with up to two decimal places."
            });
        }

        const goal = await SavingsGoal.findOne({
            _id: goalId,
            userId: req.user.userId
        });

        if (!goal) {
            return res.status(404).json({
                success: false,
                message: "Savings goal not found."
            });
        }

        if (goal.status && goal.status !== "active") {
            return res.status(400).json({
                success: false,
                message: "Contributions can only be added to active goals."
            });
        }

        let parsedDate = new Date();

        if (contributionDate !== undefined) {
            parsedDate = parseDate(contributionDate);

            if (!parsedDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid contribution date."
                });
            }
        }

        if (
            notes !== undefined &&
            (typeof notes !== "string" || notes.length > 500)
        ) {
            return res.status(400).json({
                success: false,
                message: "Notes cannot exceed 500 characters."
            });
        }

        const contribution = await SavingsContribution.create({
            userId: req.user.userId,
            goalId: goal._id,
            amount: amountInPaise,
            contributionDate: parsedDate,
            ...(notes !== undefined ? { notes: notes.trim() } : {})
        });

        return res.status(201).json({
            success: true,
            message: "Savings contribution added successfully.",
            contribution
        });

    } catch (error) {
        console.error("Create Contribution Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to add savings contribution."
        });
    }
};

// GET ALL CONTRIBUTIONS
const getContributions = async (req, res) => {
    try {
        const filter = {
            userId: req.user.userId
        };

        if (req.query.goalId) {
            if (!mongoose.isValidObjectId(req.query.goalId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid savings goal ID."
                });
            }

            filter.goalId = req.query.goalId;
        }

        const contributions = await SavingsContribution.find(filter)
            .populate("goalId", "title targetAmount")
            .sort({ contributionDate: -1, _id: -1 });

        const totalAmount = contributions.reduce(
            (sum, item) => sum + item.amount,
            0
        );

        return res.status(200).json({
            success: true,
            count: contributions.length,
            totalAmount,
            contributions
        });

    } catch (error) {
        console.error("Get Contributions Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch contributions."
        });
    }
};

// GET SINGLE CONTRIBUTION
const getContributionById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid contribution ID."
            });
        }

        const contribution = await SavingsContribution.findOne({
            _id: id,
            userId: req.user.userId
        }).populate("goalId", "title targetAmount");

        if (!contribution) {
            return res.status(404).json({
                success: false,
                message: "Savings contribution not found."
            });
        }

        return res.status(200).json({
            success: true,
            contribution
        });

    } catch (error) {
        console.error("Get Contribution Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch contribution."
        });
    }
};

// UPDATE CONTRIBUTION
const updateContribution = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid contribution ID."
            });
        }

        const contribution = await SavingsContribution.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!contribution) {
            return res.status(404).json({
                success: false,
                message: "Savings contribution not found."
            });
        }

        const { amount, contributionDate, notes } = req.body;

        if (
            amount === undefined &&
            contributionDate === undefined &&
            notes === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update."
            });
        }

        if (amount !== undefined) {
            const amountInPaise = convertToPaise(amount);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid positive amount."
                });
            }

            contribution.amount = amountInPaise;
        }

        if (contributionDate !== undefined) {
            const parsedDate = parseDate(contributionDate);

            if (!parsedDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid contribution date."
                });
            }

            contribution.contributionDate = parsedDate;
        }

        if (notes !== undefined) {
            if (
                typeof notes !== "string" ||
                notes.length > 500
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Notes cannot exceed 500 characters."
                });
            }

            contribution.notes = notes.trim();
        }

        await contribution.save();

        return res.status(200).json({
            success: true,
            message: "Contribution updated successfully.",
            contribution
        });

    } catch (error) {
        console.error("Update Contribution Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update contribution."
        });
    }
};

// DELETE CONTRIBUTION
const deleteContribution = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid contribution ID."
            });
        }

        const contribution = await SavingsContribution.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!contribution) {
            return res.status(404).json({
                success: false,
                message: "Savings contribution not found."
            });
        }

        await contribution.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Savings contribution deleted successfully."
        });

    } catch (error) {
        console.error("Delete Contribution Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete contribution."
        });
    }
};

module.exports = {
    createContribution,
    getContributions,
    getContributionById,
    updateContribution,
    deleteContribution
};