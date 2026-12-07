const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createTransaction,
    getTransactions,
    getTransactionById,
    updateTransaction,
    deleteTransaction
} = require("../controllers/transaction.controller");

// Protect all transaction routes
router.use(protect);

// Create transaction
router.post("/", createTransaction);

// Get all transactions
router.get("/", getTransactions);

// Get single transaction
router.get("/:id", getTransactionById);

// Update transaction
router.put("/:id", updateTransaction);

// Delete transaction
router.delete("/:id", deleteTransaction);

module.exports = router;