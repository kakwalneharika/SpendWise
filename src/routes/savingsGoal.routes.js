const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createSavingsGoal,
    getSavingsGoals,
    getSavingsGoalById,
    updateSavingsGoal,
    deleteSavingsGoal
} = require("../controllers/savingsGoal.controller");

router.use(protect);

router.post("/", createSavingsGoal);
router.get("/", getSavingsGoals);
router.get("/:id", getSavingsGoalById);
router.put("/:id", updateSavingsGoal);
router.delete("/:id", deleteSavingsGoal);

module.exports = router;