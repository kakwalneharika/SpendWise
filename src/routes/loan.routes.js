const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createLoan,
    getLoans,
    getLoanById,
    updateLoan,
    deleteLoan
} = require("../controllers/loan.controller");

router.use(protect);

router.post("/", createLoan);
router.get("/", getLoans);
router.get("/:id", getLoanById);
router.put("/:id", updateLoan);
router.delete("/:id", deleteLoan);

module.exports = router;