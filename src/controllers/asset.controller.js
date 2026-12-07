const mongoose = require("mongoose");
const Asset = require("../models/asset.model");

const VALID_ASSET_TYPES = [
    "cash",
    "bank_balance",
    "investment",
    "property",
    "vehicle",
    "gold",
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

const parseDate = (value) => {
    if (typeof value !== "string" || !value.trim()) {
        return null;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
};

// CREATE ASSET
const createAsset = async (req, res) => {
    try {
        const { name, assetType, currentValue, valuationDate } = req.body;

        if (!name || assetType === undefined || currentValue === undefined) {
            return res.status(400).json({
                success: false,
                message: "Name, asset type and current value are required."
            });
        }

        if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
            return res.status(400).json({
                success: false,
                message: "Asset name must be between 2 and 100 characters."
            });
        }

        if (!VALID_ASSET_TYPES.includes(assetType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid asset type."
            });
        }

        const amountInPaise = convertToPaise(currentValue);

        if (amountInPaise === null) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid non-negative value with up to two decimal places."
            });
        }

        let parsedDate = new Date();

        if (valuationDate !== undefined) {
            parsedDate = parseDate(valuationDate);

            if (!parsedDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid valuation date."
                });
            }
        }

        const asset = await Asset.create({
            userId: req.user.userId,
            name: name.trim(),
            assetType,
            currentValue: amountInPaise,
            valuationDate: parsedDate
        });

        return res.status(201).json({
            success: true,
            message: "Asset added successfully.",
            asset
        });

    } catch (error) {
        console.error("Create Asset Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to add asset."
        });
    }
};

// GET ALL ASSETS
const getAssets = async (req, res) => {
    try {
        const filter = {
            userId: req.user.userId
        };

        if (req.query.assetType) {
            if (!VALID_ASSET_TYPES.includes(req.query.assetType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid asset type filter."
                });
            }

            filter.assetType = req.query.assetType;
        }

        const assets = await Asset.find(filter)
            .sort({ valuationDate: -1, _id: -1 });

        const totalValue = assets.reduce(
            (sum, asset) => sum + asset.currentValue,
            0
        );

        const assetsByType = {};

        assets.forEach((asset) => {
            assetsByType[asset.assetType] =
                (assetsByType[asset.assetType] || 0) + asset.currentValue;
        });

        return res.status(200).json({
            success: true,
            count: assets.length,
            totalValue,
            assetsByType,
            assets
        });

    } catch (error) {
        console.error("Get Assets Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch assets."
        });
    }
};

// GET SINGLE ASSET
const getAssetById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid asset ID."
            });
        }

        const asset = await Asset.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!asset) {
            return res.status(404).json({
                success: false,
                message: "Asset not found."
            });
        }

        return res.status(200).json({
            success: true,
            asset
        });

    } catch (error) {
        console.error("Get Asset Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch asset."
        });
    }
};

// UPDATE ASSET
const updateAsset = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid asset ID."
            });
        }

        const asset = await Asset.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!asset) {
            return res.status(404).json({
                success: false,
                message: "Asset not found."
            });
        }

        const { name, assetType, currentValue, valuationDate } = req.body;

        if (
            name === undefined &&
            assetType === undefined &&
            currentValue === undefined &&
            valuationDate === undefined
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
                    message: "Asset name must be between 2 and 100 characters."
                });
            }

            asset.name = name.trim();
        }

        if (assetType !== undefined) {
            if (!VALID_ASSET_TYPES.includes(assetType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid asset type."
                });
            }

            asset.assetType = assetType;
        }

        if (currentValue !== undefined) {
            const amountInPaise = convertToPaise(currentValue);

            if (amountInPaise === null) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid non-negative value with up to two decimal places."
                });
            }

            asset.currentValue = amountInPaise;
        }

        if (valuationDate !== undefined) {
            const parsedDate = parseDate(valuationDate);

            if (!parsedDate) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid valuation date."
                });
            }

            asset.valuationDate = parsedDate;
        }

        await asset.save();

        return res.status(200).json({
            success: true,
            message: "Asset updated successfully.",
            asset
        });

    } catch (error) {
        console.error("Update Asset Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update asset."
        });
    }
};

// DELETE ASSET
const deleteAsset = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid asset ID."
            });
        }

        const asset = await Asset.findOneAndDelete({
            _id: id,
            userId: req.user.userId
        });

        if (!asset) {
            return res.status(404).json({
                success: false,
                message: "Asset not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Asset deleted successfully."
        });

    } catch (error) {
        console.error("Delete Asset Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete asset."
        });
    }
};

module.exports = {
    createAsset,
    getAssets,
    getAssetById,
    updateAsset,
    deleteAsset
};