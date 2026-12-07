const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");
const { exportTransactions } = require("../controllers/export.controller");

router.use(protect);

router.get("/transactions", exportTransactions);

module.exports = router;