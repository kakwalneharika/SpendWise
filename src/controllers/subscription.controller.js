const mongoose = require("mongoose");
const Subscription = require("../models/subscription.model");

const VALID_CYCLES = ["weekly", "monthly", "quarterly", "yearly"];
const VALID_STATUSES = ["active", "paused", "cancelled"];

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

// CREATE SUBSCRIPTION
const createSubscription = async (req, res) => {
    try {
        const {
            name,
            amount,
            billingCycle,
            startDate,
            nextRenewalDate,
            reminderEnabled
        } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            amount === undefined ||
            !billingCycle ||
            !startDate ||
            !nextRenewalDate
        ) {
            return res.status(400).json({
                success: false,
                message: "Name, amount, billing cycle, start date and next renewal date are required."
            });
        }

        if (name.trim().length < 2 || name.trim().length > 100) {
            return res.status(400).json({
                success: false,
                message: "Name must contain 2 to 100 characters."
            });
        }

        const amountInPaise = convertToPaise(amount);

        if (amountInPaise === null) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid positive amount with up to two decimal places."
            });
        }

        if (!VALID_CYCLES.includes(billingCycle)) {
            return res.status(400).json({
                success: false,
                message: "Invalid billing cycle."
            });
        }

        const parsedStartDate = parseDate(startDate);
        const parsedRenewalDate = parseDate(nextRenewalDate);

        if (!parsedStartDate || !parsedRenewalDate) {
            return res.status(400).json({
                success: false,
                message: "Invalid subscription dates."
            });
        }

        if (parsedRenewalDate < parsedStartDate) {
            return res.status(400).json({
                success: false,
                message: "Renewal date cannot be before the start date."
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

        const subscription = await Subscription.create({
            userId: req.user.userId,
            name: name.trim(),
            amount: amountInPaise,
            billingCycle,
            startDate: parsedStartDate,
            nextRenewalDate: parsedRenewalDate,
            ...(reminderEnabled !== undefined ? { reminderEnabled } : {})
        });

        return res.status(201).json({
            success: true,
            message: "Subscription created successfully.",
            subscription
        });

    } catch (error) {
        console.error("Create Subscription Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create subscription."
        });
    }
};

// GET ALL SUBSCRIPTIONS
const getSubscriptions = async (req, res) => {
    try {
        const filter = {
            userId: req.user.userId
        };

        if (req.query.status) {
            if (!VALID_STATUSES.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid subscription status."
                });
            }

            filter.status = req.query.status;
        }

        const subscriptions = await Subscription.find(filter)
            .sort({ nextRenewalDate: 1 });

        const totalAmount = subscriptions
            .filter((item) => item.status === "active")
            .reduce((sum, item) => sum + item.amount, 0);

        return res.status(200).json({
            success: true,
            count: subscriptions.length,
            activeSubscriptionAmount: totalAmount,
            subscriptions
        });

    } catch (error) {
        console.error("Get Subscriptions Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch subscriptions."
        });
    }
};

// GET SINGLE SUBSCRIPTION
const getSubscriptionById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid subscription ID."
            });
        }

        const subscription = await Subscription.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!subscription) {
            return res.status(404).json({
                success: false,
                message: "Subscription not found."
            });
        }

        return res.status(200).json({
            success: true,
            subscription
        });

    } catch (error) {
        console.error("Get Subscription Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch subscription."
        });
    }
};

// UPDATE SUBSCRIPTION
const updateSubscription = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid subscription ID."
            });
        }

        const subscription = await Subscription.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!subscription) {
            return res.status(404).json({
                success: false,
                message: "Subscription not found."
            });
        }

        const {
            name,
            amount,
            billingCycle,
            startDate,
            nextRenewalDate,
            status,
            reminderEnabled
        } = req.body;

        if (Object.keys(req.body).length === 0) {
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
                    message: "Name must contain 2 to 100 characters."
                });
            }

            subscription.name = name.trim();
        }

        if (amount !== undefined) {
            const amountInPaise = convertToPaise(amount);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid positive amount."
                });
            }

            subscription.amount = amountInPaise;
        }

        if (billingCycle !== undefined) {
            if (!VALID_CYCLES.includes(billingCycle)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid billing cycle."
                });
            }

            subscription.billingCycle = billingCycle;
        }

        if (startDate !== undefined) {
            const parsedStartDate = parseDate(startDate);

            if (!parsedStartDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid start date."
                });
            }

            subscription.startDate = parsedStartDate;
        }

        if (nextRenewalDate !== undefined) {
            const parsedRenewalDate = parseDate(nextRenewalDate);

            if (!parsedRenewalDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid renewal date."
                });
            }

            subscription.nextRenewalDate = parsedRenewalDate;
        }

        if (subscription.nextRenewalDate < subscription.startDate) {
            return res.status(400).json({
                success: false,
                message: "Renewal date cannot be before the start date."
            });
        }

        if (status !== undefined) {
            if (!VALID_STATUSES.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid subscription status."
                });
            }

            subscription.status = status;
        }

        if (reminderEnabled !== undefined) {
            if (typeof reminderEnabled !== "boolean") {
                return res.status(400).json({
                    success: false,
                    message: "reminderEnabled must be true or false."
                });
            }

            subscription.reminderEnabled = reminderEnabled;
        }

        await subscription.save();

        return res.status(200).json({
            success: true,
            message: "Subscription updated successfully.",
            subscription
        });

    } catch (error) {
        console.error("Update Subscription Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update subscription."
        });
    }
};

// DELETE SUBSCRIPTION
const deleteSubscription = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid subscription ID."
            });
        }

        const subscription = await Subscription.findOneAndDelete({
            _id: id,
            userId: req.user.userId
        });

        if (!subscription) {
            return res.status(404).json({
                success: false,
                message: "Subscription not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Subscription deleted successfully."
        });

    } catch (error) {
        console.error("Delete Subscription Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete subscription."
        });
    }
};

module.exports = {
    createSubscription,
    getSubscriptions,
    getSubscriptionById,
    updateSubscription,
    deleteSubscription
};