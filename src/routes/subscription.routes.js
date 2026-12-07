const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createSubscription,
    getSubscriptions,
    getSubscriptionById,
    updateSubscription,
    deleteSubscription
} = require("../controllers/subscription.controller");

router.use(protect);

router.post("/", createSubscription);
router.get("/", getSubscriptions);
router.get("/:id", getSubscriptionById);
router.put("/:id", updateSubscription);
router.delete("/:id", deleteSubscription);

module.exports = router;