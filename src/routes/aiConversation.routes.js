const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");
const { aiLimiter } = require("../middleware/rate-limit.middleware");

const {
    createConversation,
    getConversations,
    getConversationById,
    addMessage,
    sendMessage,
    updateConversationTitle,
    deleteConversation
} = require("../controllers/aiConversation.controller");

router.use(protect);

// Conversation management
router.post("/", createConversation);
router.get("/", getConversations);
router.get("/:id", getConversationById);

// Message management
router.post("/:id/messages", addMessage);

// Gemini AI chat with rate limiting
router.post("/:id/chat", aiLimiter, sendMessage);

// Update and delete
router.put("/:id/title", updateConversationTitle);
router.delete("/:id", deleteConversation);

module.exports = router;