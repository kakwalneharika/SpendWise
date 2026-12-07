const Category = require("../models/category.model");
const Transaction = require("../models/transaction.model");
const Budget = require("../models/budget.model");
const SavingsGoal = require("../models/savingsGoal.model");
const Subscription = require("../models/subscription.model");
const Bill = require("../models/bill.model");
const Loan = require("../models/loan.model");
const Asset = require("../models/asset.model");
const Liability = require("../models/liability.model");

const globalSearch = async (req, res) => {
    try {
        const { q } = req.query;

        if (typeof q !== "string" || !q.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter something to search."
            });
        }

        const searchTerm = q.trim();

        if (searchTerm.length < 2 || searchTerm.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Search must contain 2 to 100 characters."
            });
        }

        // Escape special regex characters
        const safeSearch = searchTerm.replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
        );

        const regex = new RegExp(safeSearch, "i");
        const userId = req.user.userId;

        const [
            categories,
            transactions,
            budgets,
            savingsGoals,
            subscriptions,
            bills,
            loans,
            assets,
            liabilities
        ] = await Promise.all([
            Category.find({
                $or: [
                    { userId },
                    { userId: null }
                ],
                name: regex
            }).limit(5).lean(),

            Transaction.find({
                userId,
                $or: [
                    { title: regex },
                    { notes: regex }
                ]
            }).select("title type amount transactionDate").limit(5).lean(),

            Budget.find({
                userId,
                name: regex
            }).limit(5).lean(),

            SavingsGoal.find({
                userId,
                $or: [
                    { title: regex },
                    { description: regex }
                ]
            }).limit(5).lean(),

            Subscription.find({
                userId,
                name: regex
            }).limit(5).lean(),

            Bill.find({
                userId,
                title: regex
            }).limit(5).lean(),

            Loan.find({
                userId,
                personOrInstitution: regex
            }).limit(5).lean(),

            Asset.find({
                userId,
                name: regex
            }).limit(5).lean(),

            Liability.find({
                userId,
                name: regex
            }).limit(5).lean()
        ]);

        const results = {
            categories,
            transactions,
            budgets,
            savingsGoals,
            subscriptions,
            bills,
            loans,
            assets,
            liabilities
        };

        const totalResults = Object.values(results).reduce(
            (total, items) => total + items.length,
            0
        );

        return res.status(200).json({
            success: true,
            searchTerm,
            totalResults,
            results
        });

    } catch (error) {
        console.error("Global Search Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to perform global search."
        });
    }
};

module.exports = {
    globalSearch
};