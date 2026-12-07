const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createLoanRepayment,
    getLoanRepayments,
    getLoanRepaymentById,
    updateLoanRepayment,
    deleteLoanRepayment
} = require("../controllers/loanRepayment.controller");

router.use(protect);

router.post("/", createLoanRepayment);
router.get("/", getLoanRepayments);
router.get("/:id", getLoanRepaymentById);
router.put("/:id", updateLoanRepayment);
router.delete("/:id", deleteLoanRepayment);

module.exports = router;