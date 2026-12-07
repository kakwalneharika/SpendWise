const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createBill,
    getBills,
    getBillById,
    updateBill,
    deleteBill
} = require("../controllers/bill.controller");

router.use(protect);

router.post("/", createBill);
router.get("/", getBills);
router.get("/:id", getBillById);
router.put("/:id", updateBill);
router.delete("/:id", deleteBill);

module.exports = router;