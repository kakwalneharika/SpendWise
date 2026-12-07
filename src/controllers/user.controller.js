const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/user.model");

const SAFE_USER_FIELDS =
    "fullName email phone profile preferences notificationPreferences isEmailVerified isActive createdAt";

const buildUserResponse = (user) => ({
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? null,
    profile: user.profile ?? {},
    preferences: user.preferences,
    notificationPreferences: user.notificationPreferences,
    isEmailVerified: user.isEmailVerified,
    createdAt: user.createdAt
});

const INDIAN_MOBILE_PATTERN = /^(?:\+91|91|0)?([6-9]\d{9})$/;

const normalizeIndianMobile = (phone) => {
    const compact = phone.trim().replace(/[\s()-]/g, "");

    if (!compact) {
        return { value: null };
    }

    const match = compact.match(INDIAN_MOBILE_PATTERN);

    if (!match) {
        return {
            error: "Please enter a valid Indian mobile number."
        };
    }

    return { value: `+91${match[1]}` };
};

const isValidBody = (body) =>
    body &&
    typeof body === "object" &&
    !Array.isArray(body);

// Get Current User Profile
const getCurrentUser = async (req, res) => {
    try {
        const { userId } = req.user;

        if (!mongoose.isValidObjectId(userId)) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const user = await User.findById(userId).select(SAFE_USER_FIELDS);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "This account is inactive."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Profile fetched successfully.",
            user: buildUserResponse(user)
        });

    } catch (error) {
        console.error("Get Current User Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch profile."
        });
    }
};

// Update Current User Profile
const updateCurrentUser = async (req, res) => {
    try {
        const { userId } = req.user;
        const allowedFields = ["fullName", "phone"];

        if (!isValidBody(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Invalid request body."
            });
        }

        const invalidFields = Object.keys(req.body).filter(
            field => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Only fullName and phone can be updated."
            });
        }

        const { fullName, phone } = req.body;

        if (!mongoose.isValidObjectId(userId)) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const updates = {};

        if (fullName !== undefined) {
            if (typeof fullName !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Full name must be a string."
                });
            }

            const trimmedName = fullName.trim();

            if (trimmedName.length < 2 || trimmedName.length > 80) {
                return res.status(400).json({
                    success: false,
                    message: "Full name must be between 2 and 80 characters."
                });
            }

            updates.fullName = trimmedName;
        }

        if (phone !== undefined) {
            if (phone === null) {
                updates.phone = null;
            } else if (typeof phone !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid Indian mobile number."
                });
            } else {
                const normalizedPhone = normalizeIndianMobile(phone);

                if (normalizedPhone.error) {
                    return res.status(400).json({
                        success: false,
                        message: normalizedPhone.error
                    });
                }

                updates.phone = normalizedPhone.value;
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one field to update."
            });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "This account is inactive."
            });
        }

        Object.assign(user, updates);
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully.",
            user: buildUserResponse(user)
        });

    } catch (error) {
        console.error("Update Current User Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to update profile."
        });
    }
};

// Update User Preferences
const updatePreferences = async (req, res) => {
    try {
        const { userId } = req.user;

        if (!isValidBody(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Invalid request body."
            });
        }

        const allowedFields = ["currency", "theme", "timezone"];

        const invalidFields = Object.keys(req.body).filter(
            field => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid preference fields."
            });
        }

        if (Object.keys(req.body).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one preference to update."
            });
        }

        const { currency, theme, timezone } = req.body;

        if (currency !== undefined && currency !== "INR") {
            return res.status(400).json({
                success: false,
                message: "Only INR currency is currently supported."
            });
        }

        if (
            theme !== undefined &&
            !["dark", "light"].includes(theme)
        ) {
            return res.status(400).json({
                success: false,
                message: "Theme must be dark or light."
            });
        }

        if (timezone !== undefined) {
            if (
                typeof timezone !== "string" ||
                timezone.trim().length === 0 ||
                timezone.length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid timezone."
                });
            }

            try {
                new Intl.DateTimeFormat("en-US", {
                    timeZone: timezone
                });
            } catch {
                return res.status(400).json({
                    success: false,
                    message: "Invalid timezone."
                });
            }
        }

        if (!mongoose.isValidObjectId(userId)) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "This account is inactive."
            });
        }

        if (currency !== undefined) {
            user.preferences.currency = currency;
        }

        if (theme !== undefined) {
            user.preferences.theme = theme;
        }

        if (timezone !== undefined) {
            user.preferences.timezone = timezone.trim();
        }

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Preferences updated successfully.",
            preferences: user.preferences
        });

    } catch (error) {
        console.error("Update Preferences Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to update preferences."
        });
    }
};

// Update Notification Preferences
const updateNotificationPreferences = async (req, res) => {
    try {
        const { userId } = req.user;

        if (!isValidBody(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Invalid request body."
            });
        }

        const allowedFields = ["inApp", "email"];

        const invalidFields = Object.keys(req.body).filter(
            field => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification preference fields."
            });
        }

        if (Object.keys(req.body).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one notification preference."
            });
        }

        for (const field of allowedFields) {
            if (
                req.body[field] !== undefined &&
                typeof req.body[field] !== "boolean"
            ) {
                return res.status(400).json({
                    success: false,
                    message: `${field} must be true or false.`
                });
            }
        }

        if (!mongoose.isValidObjectId(userId)) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "This account is inactive."
            });
        }

        if (req.body.inApp !== undefined) {
            user.notificationPreferences.inApp = req.body.inApp;
        }

        if (req.body.email !== undefined) {
            user.notificationPreferences.email = req.body.email;
        }

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Notification preferences updated successfully.",
            notificationPreferences: user.notificationPreferences
        });

    } catch (error) {
        console.error(
            "Update Notification Preferences Error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Failed to update notification preferences."
        });
    }
};

// Change Current User Password
const changePassword = async (req, res) => {
    try {
        const { userId } = req.user;

        if (!isValidBody(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Invalid request body."
            });
        }

        const allowedFields = [
            "currentPassword",
            "newPassword",
            "confirmPassword"
        ];

        const invalidFields = Object.keys(req.body).filter(
            field => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid fields in request."
            });
        }

        const {
            currentPassword,
            newPassword,
            confirmPassword
        } = req.body;

        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            typeof confirmPassword !== "string" ||
            !currentPassword ||
            !newPassword ||
            !confirmPassword
        ) {
            return res.status(400).json({
                success: false,
                message: "All password fields are required."
            });
        }

        if (newPassword.length < 8 || newPassword.length > 72) {
            return res.status(400).json({
                success: false,
                message: "New password must be between 8 and 72 characters."
            });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "New password and confirm password do not match."
            });
        }

        if (currentPassword === newPassword) {
            return res.status(400).json({
                success: false,
                message: "New password must be different from current password."
            });
        }

        if (!mongoose.isValidObjectId(userId)) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        const user = await User.findById(userId).select(
            "+passwordHash isActive"
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "This account is inactive."
            });
        }

        const isCurrentPasswordValid =
            await user.comparePassword(currentPassword);

        if (!isCurrentPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Current password is incorrect."
            });
        }

        const salt = await bcrypt.genSalt(12);
        user.passwordHash = await bcrypt.hash(newPassword, salt);

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Password changed successfully."
        });

    } catch (error) {
        console.error("Change Password Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to change password."
        });
    }
};

module.exports = {
    getCurrentUser,
    updateCurrentUser,
    updatePreferences,
    updateNotificationPreferences,
    changePassword
};