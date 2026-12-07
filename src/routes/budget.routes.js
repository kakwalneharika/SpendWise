const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createBudget,
    getBudgets,
    getBudgetById,
    updateBudget,
    deleteBudget
} = require("../controllers/budget.controller");

// Protect all budget routes
router.use(protect);

// Create budget
router.post("/", createBudget);

// Get all budgets
router.get("/", getBudgets);

// Get budget by ID
router.get("/:id", getBudgetById);

// Update budget
router.put("/:id", updateBudget);

// Delete budget
router.delete("/:id", deleteBudget);

module.exports = router;