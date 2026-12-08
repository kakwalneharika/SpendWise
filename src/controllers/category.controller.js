const mongoose = require("mongoose");
const Category = require("../models/category.model");
const Transaction = require("../models/transaction.model");

const isValidCategoryId = (id) => mongoose.isValidObjectId(id);

const validateName = (name) => {
    return (
        typeof name === "string" &&
        name.trim().length >= 2 &&
        name.trim().length <= 50
    );
};

const validateIcon = (icon) => {
    return (
        icon === undefined ||
        (
            typeof icon === "string" &&
            icon.trim().length >= 1 &&
            icon.trim().length <= 40
        )
    );
};

// Create Category
const createCategory = async (req, res) => {
    try {
        const { name, type, icon } = req.body;

        if (!validateName(name)) {
            return res.status(400).json({
                success: false,
                message: "Category name must be between 2 and 50 characters."
            });
        }

        if (!["income", "expense"].includes(type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category type."
            });
        }

        if (!validateIcon(icon)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category icon."
            });
        }

        const category = await Category.create({
            userId: req.user.userId,
            name: name.trim(),
            type,
            ...(icon !== undefined ? { icon: icon.trim() } : {})
        });

        return res.status(201).json({
            success: true,
            message: "Category created successfully.",
            category
        });

    } catch (error) {
        console.error("Create Category Error:", error.message);

        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid category information."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create category."
        });
    }
};

// Get All Categories
const getCategories = async (req, res) => {
    try {
        const categories = await Category.find({
            $or: [
                { userId: req.user.userId },
                { userId: null }
            ]
        }).sort({ type: 1, name: 1 });

        return res.status(200).json({
            success: true,
            count: categories.length,
            categories
        });

    } catch (error) {
        console.error("Get Categories Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch categories."
        });
    }
};

// Update Category
const updateCategory = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, type, icon } = req.body;

        if (!isValidCategoryId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID."
            });
        }

        if (name !== undefined && !validateName(name)) {
            return res.status(400).json({
                success: false,
                message: "Category name must be between 2 and 50 characters."
            });
        }

        if (type !== undefined && !["income", "expense"].includes(type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category type."
            });
        }

        if (!validateIcon(icon)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category icon."
            });
        }

        const updates = {};

        if (name !== undefined) updates.name = name.trim();
        if (type !== undefined) updates.type = type;
        if (icon !== undefined) updates.icon = icon.trim();

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update."
            });
        }

        const category = await Category.findOneAndUpdate(
            {
                _id: id,
                userId: req.user.userId
            },
            updates,
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Category updated successfully.",
            category
        });

    } catch (error) {
        console.error("Update Category Error:", error.message);

        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid category information."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update category."
        });
    }
};

// Delete Category
const deleteCategory = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidCategoryId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID."
            });
        }

        const category = await Category.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        const existingTransaction = await Transaction.findOne({
            userId: req.user.userId,
            categoryId: category._id
        });

        if (existingTransaction) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete a category linked to existing transactions."
            });
        }

        await category.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Category deleted successfully."
        });

    } catch (error) {
        console.error("Delete Category Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to delete category."
        });
    }
};

module.exports = {
    createCategory,
    getCategories,
    updateCategory,
    deleteCategory
};