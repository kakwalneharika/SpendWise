const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
    {
        fullName: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 80
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        passwordHash: {
            type: String,
            required: true,
            select: false
        },

        phone: {
            type: String,
            trim: true
        },

        profile: {
            profileImage: {
                type: String
            }
        },

        preferences: {
            currency: {
                type: String,
                default: "INR",
                enum: ["INR"]
            },

            theme: {
                type: String,
                default: "dark",
                enum: ["dark", "light"]
            },

            timezone: {
                type: String,
                default: "Asia/Kolkata"
            }
        },

        notificationPreferences: {
            inApp: {
                type: Boolean,
                default: true
            },

            email: {
                type: Boolean,
                default: true
            }
        },

        isEmailVerified: {
            type: Boolean,
            default: false
        },

        isActive: {
            type: Boolean,
            default: true
        },

        lastLoginAt: {
            type: Date
        }
    },

    {
        timestamps: true
    }
);

// Compare entered password with stored password hash
userSchema.methods.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.passwordHash);
};

const User = mongoose.model("User", userSchema, "users");

module.exports = User;