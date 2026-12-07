const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createContribution,
    getContributions,
    getContributionById,
    updateContribution,
    deleteContribution
} = require("../controllers/savingsContribution.controller");

router.use(protect);

router.post("/", createContribution);
router.get("/", getContributions);
router.get("/:id", getContributionById);
router.put("/:id", updateContribution);
router.delete("/:id", deleteContribution);

module.exports = router;