const mongoose = require("mongoose");
const Transaction = require("../models/transaction.model");
const Category = require("../models/category.model");

const PAYMENT_METHODS = [
    "cash",
    "upi",
    "card",
    "bank_transfer",
    "wallet",
    "other"
];

const TIME_ZONE = "Asia/Kolkata";

// Validate and convert rupees to paise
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

// Get calendar date parts in the configured timezone
const getDateParts = (date) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(date);

    const result = {};

    for (const part of parts) {
        if (part.type !== "literal") {
            result[part.type] = Number(part.value);
        }
    }

    return result;
};

// Convert a calendar date into its UTC storage instant.
// India uses UTC+05:30.
const calendarDateToUTC = (year, month, day, endOfDay = false) => {
    const hours = endOfDay ? 18 : 0;
    const minutes = endOfDay ? 29 : 30;
    const seconds = endOfDay ? 59 : 0;
    const milliseconds = endOfDay ? 999 : 0;

    const date = new Date(Date.UTC(
        year,
        month - 1,
        day,
        hours,
        minutes,
        seconds,
        milliseconds
    ));

    return date;
};

// Validate and parse transaction date
const parseDate = (value) => {
    if (typeof value !== "string" || !value.trim()) {
        return null;
    }

    const dateValue = value.trim();

    // Calendar date: YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
        const [year, month, day] = dateValue.split("-").map(Number);

        const check = new Date(Date.UTC(year, month - 1, day));

        if (
            check.getUTCFullYear() !== year ||
            check.getUTCMonth() !== month - 1 ||
            check.getUTCDate() !== day
        ) {
            return null;
        }

        return calendarDateToUTC(year, month, day);
    }

    // Full ISO date-time
    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date;
};

// Get the UTC boundaries for a calendar date in India
const getDateBoundary = (value, endOfDay = false) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }

    const [year, month, day] = value.split("-").map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));

    if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day
    ) {
        return null;
    }

    return calendarDateToUTC(year, month, day, endOfDay);
};

// Check category ownership and transaction type
const findValidCategory = async (categoryId, userId, type) => {
    if (!mongoose.isValidObjectId(categoryId)) {
        return null;
    }

    return Category.findOne({
        _id: categoryId,
        type,
        $or: [
            { userId },
            { userId: null }
        ]
    });
};

// CREATE TRANSACTION
const createTransaction = async (req, res) => {
    try {
        const {
            type,
            amount,
            categoryId,
            title,
            paymentMethod,
            transactionDate,
            notes
        } = req.body;

        if (
            !type ||
            amount === undefined ||
            !categoryId ||
            title === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Type, amount, category and title are required."
            });
        }

        if (!["income", "expense"].includes(type)) {
            return res.status(400).json({
                success: false,
                message: "Type must be income or expense."
            });
        }

        const amountInPaise = convertToPaise(amount);

        if (amountInPaise === null) {
            return res.status(400).json({
                success: false,
                message: "Amount must be positive and have up to two decimal places."
            });
        }

        if (
            typeof title !== "string" ||
            !title.trim() ||
            title.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Title must be between 1 and 100 characters."
            });
        }

        if (
            paymentMethod !== undefined &&
            !PAYMENT_METHODS.includes(paymentMethod)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        const category = await findValidCategory(
            categoryId,
            req.user.userId,
            type
        );

        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found or category type does not match."
            });
        }

        let parsedDate;

        if (transactionDate !== undefined) {
            parsedDate = parseDate(transactionDate);

            if (!parsedDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid transaction date. Use YYYY-MM-DD or a valid ISO date-time."
                });
            }
        } else {
            const today = getDateParts(new Date());
            parsedDate = calendarDateToUTC(
                today.year,
                today.month,
                today.day
            );
        }

        if (
            notes !== undefined &&
            (typeof notes !== "string" || notes.length > 500)
        ) {
            return res.status(400).json({
                success: false,
                message: "Notes must be text and cannot exceed 500 characters."
            });
        }

        const transactionData = {
            userId: req.user.userId,
            type,
            amount: amountInPaise,
            categoryId: category._id,
            title: title.trim(),
            transactionDate: parsedDate
        };

        if (paymentMethod !== undefined) {
            transactionData.paymentMethod = paymentMethod;
        }

        if (notes !== undefined) {
            transactionData.notes = notes.trim();
        }

        const transaction = await Transaction.create(transactionData);

        return res.status(201).json({
            success: true,
            message: "Transaction created successfully.",
            transaction
        });

    } catch (error) {
        console.error("Create Transaction Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create transaction."
        });
    }
};

// GET ALL TRANSACTIONS
const getTransactions = async (req, res) => {
    try {
        const {
            type,
            categoryId,
            startDate,
            endDate,
            search,
            sortBy = "transactionDate",
            order = "desc",
            page = "1",
            limit = "10"
        } = req.query;

        const filter = {
            userId: req.user.userId
        };

        if (type !== undefined) {
            if (!["income", "expense"].includes(type)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid transaction type."
                });
            }

            filter.type = type;
        }

        if (categoryId !== undefined) {
            if (!mongoose.isValidObjectId(categoryId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid category ID."
                });
            }

            filter.categoryId = categoryId;
        }

        // Filter by calendar dates in Asia/Kolkata
        if (startDate !== undefined || endDate !== undefined) {
            filter.transactionDate = {};

            if (startDate !== undefined) {
                const start = getDateBoundary(startDate);

                if (!start) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid start date. Use YYYY-MM-DD."
                    });
                }

                filter.transactionDate.$gte = start;
            }

            if (endDate !== undefined) {
                const end = getDateBoundary(endDate, true);

                if (!end) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid end date. Use YYYY-MM-DD."
                    });
                }

                filter.transactionDate.$lte = end;
            }

            if (
                filter.transactionDate.$gte &&
                filter.transactionDate.$lte &&
                filter.transactionDate.$gte > filter.transactionDate.$lte
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Start date cannot be after end date."
                });
            }
        }

        if (search !== undefined) {
            if (typeof search !== "string" || search.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: "Search must be text and cannot exceed 100 characters."
                });
            }

            if (search.trim()) {
                const safeSearch = search.trim().replace(
                    /[.*+?^${}()|[\]\\]/g,
                    "\\$&"
                );

                filter.$or = [
                    {
                        title: {
                            $regex: safeSearch,
                            $options: "i"
                        }
                    },
                    {
                        notes: {
                            $regex: safeSearch,
                            $options: "i"
                        }
                    }
                ];
            }
        }

        const allowedSortFields = [
            "transactionDate",
            "amount",
            "createdAt"
        ];

        if (!allowedSortFields.includes(sortBy)) {
            return res.status(400).json({
                success: false,
                message: "Invalid sorting field."
            });
        }

        if (!["asc", "desc"].includes(order)) {
            return res.status(400).json({
                success: false,
                message: "Invalid sorting order."
            });
        }

        const sortOrder = order === "asc" ? 1 : -1;

        const sortOptions = {
            [sortBy]: sortOrder,
            _id: sortOrder
        };

        const currentPage = Number(page);
        const pageLimit = Number(limit);

        if (
            !Number.isSafeInteger(currentPage) ||
            currentPage < 1 ||
            !Number.isSafeInteger(pageLimit) ||
            pageLimit < 1 ||
            pageLimit > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100."
            });
        }

        const skip = (currentPage - 1) * pageLimit;

        if (!Number.isSafeInteger(skip)) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination values."
            });
        }

        const totalTransactions = await Transaction.countDocuments(filter);

        const transactions = await Transaction.find(filter)
            .populate("categoryId", "name type icon")
            .sort(sortOptions)
            .skip(skip)
            .limit(pageLimit);

        return res.status(200).json({
            success: true,
            count: transactions.length,
            totalTransactions,
            currentPage,
            totalPages: Math.ceil(totalTransactions / pageLimit),
            transactions
        });

    } catch (error) {
        console.error("Get Transactions Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch transactions."
        });
    }
};

// GET SINGLE TRANSACTION
const getTransactionById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid transaction ID."
            });
        }

        const transaction = await Transaction.findOne({
            _id: id,
            userId: req.user.userId
        }).populate("categoryId", "name type icon");

        if (!transaction) {
            return res.status(404).json({
                success: false,
                message: "Transaction not found."
            });
        }

        return res.status(200).json({
            success: true,
            transaction
        });

    } catch (error) {
        console.error("Get Transaction Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch transaction."
        });
    }
};

// UPDATE TRANSACTION
const updateTransaction = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid transaction ID."
            });
        }

        const transaction = await Transaction.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!transaction) {
            return res.status(404).json({
                success: false,
                message: "Transaction not found."
            });
        }

        const {
            type,
            amount,
            categoryId,
            title,
            paymentMethod,
            transactionDate,
            notes
        } = req.body;

        const updates = {};
        const updatedType = type !== undefined ? type : transaction.type;

        if (type !== undefined) {
            if (!["income", "expense"].includes(type)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid transaction type."
                });
            }

            updates.type = type;
        }

        if (amount !== undefined) {
            const amountInPaise = convertToPaise(amount);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Amount must be positive and have up to two decimal places."
                });
            }

            updates.amount = amountInPaise;
        }

        if (title !== undefined) {
            if (
                typeof title !== "string" ||
                !title.trim() ||
                title.trim().length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid transaction title."
                });
            }

            updates.title = title.trim();
        }

        if (paymentMethod !== undefined) {
            if (!PAYMENT_METHODS.includes(paymentMethod)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment method."
                });
            }

            updates.paymentMethod = paymentMethod;
        }

        if (transactionDate !== undefined) {
            const parsedDate = parseDate(transactionDate);

            if (!parsedDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid transaction date."
                });
            }

            updates.transactionDate = parsedDate;
        }

        if (notes !== undefined) {
            if (typeof notes !== "string" || notes.length > 500) {
                return res.status(400).json({
                    success: false,
                    message: "Notes must be text and cannot exceed 500 characters."
                });
            }

            updates.notes = notes.trim();
        }

        if (categoryId !== undefined || type !== undefined) {
            const newCategoryId =
                categoryId !== undefined
                    ? categoryId
                    : transaction.categoryId;

            const category = await findValidCategory(
                newCategoryId,
                req.user.userId,
                updatedType
            );

            if (!category) {
                return res.status(404).json({
                    success: false,
                    message: "Category not found or category type does not match."
                });
            }

            updates.categoryId = category._id;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one valid field to update."
            });
        }

        Object.assign(transaction, updates);

        await transaction.save();

        return res.status(200).json({
            success: true,
            message: "Transaction updated successfully.",
            transaction
        });

    } catch (error) {
        console.error("Update Transaction Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update transaction."
        });
    }
};

// DELETE TRANSACTION
const deleteTransaction = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid transaction ID."
            });
        }

        const transaction = await Transaction.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!transaction) {
            return res.status(404).json({
                success: false,
                message: "Transaction not found."
            });
        }

        await transaction.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Transaction deleted successfully."
        });

    } catch (error) {
        console.error("Delete Transaction Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete transaction."
        });
    }
};

module.exports = {
    createTransaction,
    getTransactions,
    getTransactionById,
    updateTransaction,
    deleteTransaction
};