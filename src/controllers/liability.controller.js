const mongoose = require("mongoose");
const Liability = require("../models/liability.model");

const VALID_LIABILITY_TYPES = [
    "credit_card",
    "personal_loan",
    "home_loan",
    "vehicle_loan",
    "other"
];

const convertToPaise = (amount) => {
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

// CREATE LIABILITY
const createLiability = async (req, res) => {
    try {
        const { name, liabilityType, outstandingAmount } = req.body;

        if (
            !name ||
            liabilityType === undefined ||
            outstandingAmount === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Name, liability type and outstanding amount are required."
            });
        }

        if (
            typeof name !== "string" ||
            name.trim().length < 2 ||
            name.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Liability name must be between 2 and 100 characters."
            });
        }

        if (!VALID_LIABILITY_TYPES.includes(liabilityType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid liability type."
            });
        }

        const amountInPaise = convertToPaise(outstandingAmount);

        if (amountInPaise === null) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid non-negative amount with up to two decimal places."
            });
        }

        const liability = await Liability.create({
            userId: req.user.userId,
            name: name.trim(),
            liabilityType,
            outstandingAmount: amountInPaise
        });

        return res.status(201).json({
            success: true,
            message: "Liability added successfully.",
            liability
        });

    } catch (error) {
        console.error("Create Liability Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to add liability."
        });
    }
};

// GET ALL LIABILITIES
const getLiabilities = async (req, res) => {
    try {
        const filter = {
            userId: req.user.userId
        };

        if (req.query.liabilityType) {
            if (!VALID_LIABILITY_TYPES.includes(req.query.liabilityType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid liability type filter."
                });
            }

            filter.liabilityType = req.query.liabilityType;
        }

        const liabilities = await Liability.find(filter)
            .sort({ updatedAt: -1, _id: -1 });

        const totalOutstanding = liabilities.reduce(
            (sum, liability) => sum + liability.outstandingAmount,
            0
        );

        const liabilitiesByType = {};

        liabilities.forEach((liability) => {
            liabilitiesByType[liability.liabilityType] =
                (liabilitiesByType[liability.liabilityType] || 0) +
                liability.outstandingAmount;
        });

        return res.status(200).json({
            success: true,
            count: liabilities.length,
            totalOutstanding,
            liabilitiesByType,
            liabilities
        });

    } catch (error) {
        console.error("Get Liabilities Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch liabilities."
        });
    }
};

// GET SINGLE LIABILITY
const getLiabilityById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid liability ID."
            });
        }

        const liability = await Liability.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!liability) {
            return res.status(404).json({
                success: false,
                message: "Liability not found."
            });
        }

        return res.status(200).json({
            success: true,
            liability
        });

    } catch (error) {
        console.error("Get Liability Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch liability."
        });
    }
};

// UPDATE LIABILITY
const updateLiability = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid liability ID."
            });
        }

        const liability = await Liability.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!liability) {
            return res.status(404).json({
                success: false,
                message: "Liability not found."
            });
        }

        const { name, liabilityType, outstandingAmount } = req.body;

        if (
            name === undefined &&
            liabilityType === undefined &&
            outstandingAmount === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update."
            });
        }

        if (name !== undefined) {
            if (
                typeof name !== "string" ||
                name.trim().length < 2 ||
                name.trim().length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Liability name must be between 2 and 100 characters."
                });
            }

            liability.name = name.trim();
        }

        if (liabilityType !== undefined) {
            if (!VALID_LIABILITY_TYPES.includes(liabilityType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid liability type."
                });
            }

            liability.liabilityType = liabilityType;
        }

        if (outstandingAmount !== undefined) {
            const amountInPaise = convertToPaise(outstandingAmount);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid non-negative amount with up to two decimal places."
                });
            }

            liability.outstandingAmount = amountInPaise;
        }

        await liability.save();

        return res.status(200).json({
            success: true,
            message: "Liability updated successfully.",
            liability
        });

    } catch (error) {
        console.error("Update Liability Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update liability."
        });
    }
};

// DELETE LIABILITY
const deleteLiability = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid liability ID."
            });
        }

        const liability = await Liability.findOneAndDelete({
            _id: id,
            userId: req.user.userId
        });

        if (!liability) {
            return res.status(404).json({
                success: false,
                message: "Liability not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Liability deleted successfully."
        });

    } catch (error) {
        console.error("Delete Liability Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete liability."
        });
    }
};

module.exports = {
    createLiability,
    getLiabilities,
    getLiabilityById,
    updateLiability,
    deleteLiability
};