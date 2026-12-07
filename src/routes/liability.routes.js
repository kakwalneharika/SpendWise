const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createLiability,
    getLiabilities,
    getLiabilityById,
    updateLiability,
    deleteLiability
} = require("../controllers/liability.controller");

router.use(protect);

router.post("/", createLiability);
router.get("/", getLiabilities);
router.get("/:id", getLiabilityById);
router.put("/:id", updateLiability);
router.delete("/:id", deleteLiability);

module.exports = router;