const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const {
    User,
    Category,
    Transaction,
    Budget,
    SavingsGoal,
    SavingsContribution,
    Subscription,
    Bill,
    BillPayment,
    Loan,
    LoanRepayment,
    Asset,
    Liability,
    Notification,
    Receipt,
    AIConversation
} = require("../models");

const deleteAccount = async (req, res) => {
    const userId = req.user.userId;
    const { currentPassword, confirmation } = req.body || {};

    if (
        typeof currentPassword !== "string" ||
        !currentPassword ||
        confirmation !== "DELETE"
    ) {
        return res.status(400).json({
            success: false,
            message: 'Enter your current password and type "DELETE" to confirm.'
        });
    }

    if (!mongoose.isValidObjectId(userId)) {
        return res.status(404).json({
            success: false,
            message: "User not found."
        });
    }

    try {
        const user = await User.findById(userId).select("+passwordHash");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Account is already inactive."
            });
        }

        const passwordIsValid = await bcrypt.compare(
            currentPassword,
            user.passwordHash
        );

        if (!passwordIsValid) {
            return res.status(401).json({
                success: false,
                message: "Current password is incorrect."
            });
        }

        const models = [
            Transaction,
            Budget,
            SavingsGoal,
            SavingsContribution,
            Subscription,
            Bill,
            BillPayment,
            Loan,
            LoanRepayment,
            Asset,
            Liability,
            Notification,
            Receipt,
            AIConversation,
            Category
        ];

        // Delete only records belonging to this user.
        for (const Model of models) {
            await Model.deleteMany({ userId });
        }

        await User.deleteOne({ _id: userId });

        return res.status(200).json({
            success: true,
            message: "Account and associated data deleted successfully."
        });

    } catch (error) {
        console.error("Delete Account Error:", error);

        return res.status(500).json({
            success: false,
            message: "Account deletion could not be completed. Please contact support."
        });
    }
};

module.exports = {
    deleteAccount
};