const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const categoryRoutes = require("./routes/category.routes");
const transactionRoutes = require("./routes/transaction.routes");
const budgetRoutes = require("./routes/budget.routes");
const savingsGoalRoutes = require("./routes/savingsGoal.routes");
const savingsContributionRoutes = require("./routes/savingsContribution.routes");
const subscriptionRoutes = require("./routes/subscription.routes");
const billRoutes = require("./routes/bill.routes");
const billPaymentRoutes = require("./routes/billPayment.routes");
const loanRoutes = require("./routes/loan.routes");
const loanRepaymentRoutes = require("./routes/loanRepayment.routes");
const assetRoutes = require("./routes/asset.routes");
const liabilityRoutes = require("./routes/liability.routes");
const notificationRoutes = require("./routes/notification.routes");
const receiptRoutes = require("./routes/receipt.routes");
const aiConversationRoutes = require("./routes/aiConversation.routes");
const searchRoutes = require("./routes/search.routes");
const exportRoutes = require("./routes/export.routes");
const accountRoutes = require("./routes/account.routes");

const app = express();

// CORS configuration
const allowedOrigins = (process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests without an Origin header (e.g. Postman).
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error("Origin not allowed by CORS."));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

// General Middleware
app.use(express.json({ limit: "1mb" }));

app.use(express.urlencoded({
    extended: true,
    limit: "1mb"
}));

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/budgets", budgetRoutes);
app.use("/api/savings-goals", savingsGoalRoutes);
app.use("/api/savings-contributions", savingsContributionRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/bills", billRoutes);
app.use("/api/bills", billPaymentRoutes);
app.use("/api/loans", loanRoutes);
app.use("/api/loan-repayments", loanRepaymentRoutes);
app.use("/api/assets", assetRoutes);
app.use("/api/liabilities", liabilityRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/receipts", receiptRoutes);
app.use("/api/ai-conversations", aiConversationRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/export", exportRoutes);
app.use("/api/account", accountRoutes);

// Welcome Route
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to SpendWise Finance Platform!",
        version: "1.0.0"
    });
});

// Health Check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "SpendWise server is healthy"
    });
});

// 404 Handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "The requested resource was not found."
    });
});

// Global Error Handler
app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    // CORS rejection
    if (err.message === "Origin not allowed by CORS.") {
        return res.status(403).json({
            success: false,
            message: "This origin is not allowed."
        });
    }

    // Invalid JSON request
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON request body."
        });
    }

    // Request body exceeds the configured limit
    if (err.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "Request body is too large."
        });
    }

    // Log diagnostic details on the server only
    console.error("Unhandled application error:", err.message);

    return res.status(500).json({
        success: false,
        message: "An unexpected server error occurred. Please try again later."
    });
});

module.exports = app;