const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createReceipt,
    getReceipts,
    getReceiptById,
    updateReceipt,
    deleteReceipt
} = require("../controllers/receipt.controller");

router.use(protect);

router.post("/", createReceipt);
router.get("/", getReceipts);
router.get("/:id", getReceiptById);
router.put("/:id", updateReceipt);
router.delete("/:id", deleteReceipt);

module.exports = router;