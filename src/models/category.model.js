const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 50
        },

        type: {
            type: String,
            required: true,
            enum: ["income", "expense"]
        },

        icon: {
            type: String,
            default: "circle",
            maxlength: 40
        },

        isDefault: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

const Category = mongoose.model(
    "Category",
    categorySchema,
    "categories"
);

module.exports = Category;