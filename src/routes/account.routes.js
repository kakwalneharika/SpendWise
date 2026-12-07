const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");
const { deleteAccount } = require("../controllers/account.controller");

router.use(protect);

router.delete("/delete", deleteAccount);

module.exports = router;