const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    addBillPayment,
    getBillPayments,
    deleteBillPayment
} = require("../controllers/billPayment.controller");

router.use(protect);

router.post("/:id/payments", addBillPayment);
router.get("/:id/payments", getBillPayments);
router.delete("/:id/payments/:paymentId", deleteBillPayment);

module.exports = router;