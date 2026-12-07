const mongoose = require("mongoose");
const Receipt = require("../models/receipt.model");
const Category = require("../models/category.model");

const VALID_STATUSES = ["pending", "verified", "rejected"];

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

const parseDate = (value) => {
    if (typeof value !== "string" || !value.trim()) {
        return null;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
};

// VALIDATE SUGGESTED CATEGORY
const validateCategory = async (categoryId, userId) => {
    if (!mongoose.isValidObjectId(categoryId)) {
        return false;
    }

    const category = await Category.findOne({
        _id: categoryId,
        $or: [
            { userId },
            { userId: null }
        ],
        type: "expense"
    });

    return Boolean(category);
};

// CREATE RECEIPT
const createReceipt = async (req, res) => {
    try {
        const {
            fileName,
            fileUrl,
            merchant,
            amount,
            purchaseDate,
            suggestedCategoryId
        } = req.body;

        if (!fileName || !fileUrl) {
            return res.status(400).json({
                success: false,
                message: "File name and file reference are required."
            });
        }

        if (
            typeof fileName !== "string" ||
            !fileName.trim() ||
            fileName.trim().length > 255
        ) {
            return res.status(400).json({
                success: false,
                message: "File name must not exceed 255 characters."
            });
        }

        if (
            typeof fileUrl !== "string" ||
            !fileUrl.trim() ||
            fileUrl.trim().length > 2048
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid file reference is required."
            });
        }

        const receiptData = {
            userId: req.user.userId,
            fileName: fileName.trim(),
            fileUrl: fileUrl.trim()
        };

        if (merchant !== undefined) {
            if (
                typeof merchant !== "string" ||
                merchant.length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Merchant name cannot exceed 100 characters."
                });
            }

            receiptData.merchant = merchant.trim();
        }

        if (amount !== undefined && amount !== null) {
            const amountInPaise = convertToPaise(amount);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid non-negative amount with up to two decimal places."
                });
            }

            receiptData.amount = amountInPaise;
        }

        if (purchaseDate !== undefined && purchaseDate !== null) {
            const parsedDate = parseDate(purchaseDate);

            if (!parsedDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid purchase date."
                });
            }

            receiptData.purchaseDate = parsedDate;
        }

        if (suggestedCategoryId !== undefined && suggestedCategoryId !== null) {
            const isValid = await validateCategory(
                suggestedCategoryId,
                req.user.userId
            );

            if (!isValid) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid or unavailable expense category."
                });
            }

            receiptData.suggestedCategoryId = suggestedCategoryId;
        }

        const receipt = await Receipt.create(receiptData);

        return res.status(201).json({
            success: true,
            message: "Receipt record created successfully.",
            receipt
        });

    } catch (error) {
        console.error("Create Receipt Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create receipt record."
        });
    }
};

// GET ALL RECEIPTS
const getReceipts = async (req, res) => {
    try {
        const filter = {
            userId: req.user.userId
        };

        if (req.query.verificationStatus) {
            if (!VALID_STATUSES.includes(req.query.verificationStatus)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid verification status."
                });
            }

            filter.verificationStatus = req.query.verificationStatus;
        }

        const receipts = await Receipt.find(filter)
            .populate("suggestedCategoryId", "name type icon")
            .sort({ createdAt: -1, _id: -1 });

        return res.status(200).json({
            success: true,
            count: receipts.length,
            receipts
        });

    } catch (error) {
        console.error("Get Receipts Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch receipts."
        });
    }
};

// GET SINGLE RECEIPT
const getReceiptById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid receipt ID."
            });
        }

        const receipt = await Receipt.findOne({
            _id: id,
            userId: req.user.userId
        }).populate("suggestedCategoryId", "name type icon");

        if (!receipt) {
            return res.status(404).json({
                success: false,
                message: "Receipt not found."
            });
        }

        return res.status(200).json({
            success: true,
            receipt
        });

    } catch (error) {
        console.error("Get Receipt Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch receipt."
        });
    }
};

// UPDATE RECEIPT
const updateReceipt = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid receipt ID."
            });
        }

        const receipt = await Receipt.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!receipt) {
            return res.status(404).json({
                success: false,
                message: "Receipt not found."
            });
        }

        const {
            fileName,
            fileUrl,
            merchant,
            amount,
            purchaseDate,
            suggestedCategoryId,
            verificationStatus
        } = req.body;

        if (
            fileName === undefined &&
            fileUrl === undefined &&
            merchant === undefined &&
            amount === undefined &&
            purchaseDate === undefined &&
            suggestedCategoryId === undefined &&
            verificationStatus === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update."
            });
        }

        if (fileName !== undefined) {
            if (
                typeof fileName !== "string" ||
                !fileName.trim() ||
                fileName.trim().length > 255
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid file name."
                });
            }

            receipt.fileName = fileName.trim();
        }

        if (fileUrl !== undefined) {
            if (
                typeof fileUrl !== "string" ||
                !fileUrl.trim() ||
                fileUrl.trim().length > 2048
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid file reference."
                });
            }

            receipt.fileUrl = fileUrl.trim();
        }

        if (merchant !== undefined) {
            if (
                typeof merchant !== "string" ||
                merchant.length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Merchant name cannot exceed 100 characters."
                });
            }

            receipt.merchant = merchant.trim();
        }

        if (amount !== undefined) {
            if (amount === null) {
                receipt.amount = undefined;
            } else {
                const amountInPaise = convertToPaise(amount);

                if (amountInPaise === null) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid receipt amount."
                    });
                }

                receipt.amount = amountInPaise;
            }
        }

        if (purchaseDate !== undefined) {
            if (purchaseDate === null) {
                receipt.purchaseDate = undefined;
            } else {
                const parsedDate = parseDate(purchaseDate);

                if (!parsedDate) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid purchase date."
                    });
                }

                receipt.purchaseDate = parsedDate;
            }
        }

        if (suggestedCategoryId !== undefined) {
            if (suggestedCategoryId === null || suggestedCategoryId === "") {
                receipt.suggestedCategoryId = undefined;
            } else {
                const isValid = await validateCategory(
                    suggestedCategoryId,
                    req.user.userId
                );

                if (!isValid) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid or unavailable expense category."
                    });
                }

                receipt.suggestedCategoryId = suggestedCategoryId;
            }
        }

        if (verificationStatus !== undefined) {
            if (!VALID_STATUSES.includes(verificationStatus)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid verification status."
                });
            }

            receipt.verificationStatus = verificationStatus;
        }

        await receipt.save();

        return res.status(200).json({
            success: true,
            message: "Receipt updated successfully.",
            receipt
        });

    } catch (error) {
        console.error("Update Receipt Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update receipt."
        });
    }
};

// DELETE RECEIPT RECORD
const deleteReceipt = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid receipt ID."
            });
        }

        const receipt = await Receipt.findOneAndDelete({
            _id: id,
            userId: req.user.userId
        });

        if (!receipt) {
            return res.status(404).json({
                success: false,
                message: "Receipt not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Receipt record deleted successfully."
        });

    } catch (error) {
        console.error("Delete Receipt Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete receipt."
        });
    }
};

module.exports = {
    createReceipt,
    getReceipts,
    getReceiptById,
    updateReceipt,
    deleteReceipt
};