const mongoose = require("mongoose");

const AIConversation = require("../models/aiConversation.model");
const { generateAIResponse } = require("../services/gemini.service");

// CREATE CONVERSATION
const createConversation = async (req, res) => {
    try {
        const { title } = req.body;

        if (
            title !== undefined &&
            (
                typeof title !== "string" ||
                title.trim().length > 150
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Conversation title cannot exceed 150 characters."
            });
        }

        const conversation = await AIConversation.create({
            userId: req.user.userId,
            ...(typeof title === "string" && title.trim()
                ? { title: title.trim() }
                : {}),
            messages: []
        });

        return res.status(201).json({
            success: true,
            message: "Conversation created successfully.",
            conversation
        });

    } catch (error) {
        console.error("Create Conversation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create conversation."
        });
    }
};

// GET ALL CONVERSATIONS
const getConversations = async (req, res) => {
    try {
        const conversations = await AIConversation.find({
            userId: req.user.userId
        })
            .select("title createdAt updatedAt messages")
            .sort({ updatedAt: -1, _id: -1 });

        const conversationList = conversations.map((conversation) => ({
            _id: conversation._id,
            title: conversation.title,
            messageCount: conversation.messages.length,
            lastMessage: conversation.messages.length
                ? conversation.messages[conversation.messages.length - 1]
                : null,
            createdAt: conversation.createdAt,
            updatedAt: conversation.updatedAt
        }));

        return res.status(200).json({
            success: true,
            count: conversationList.length,
            conversations: conversationList
        });

    } catch (error) {
        console.error("Get Conversations Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch conversations."
        });
    }
};

// GET SINGLE CONVERSATION
const getConversationById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        const conversation = await AIConversation.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        return res.status(200).json({
            success: true,
            conversation
        });

    } catch (error) {
        console.error("Get Conversation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch conversation."
        });
    }
};

// ADD MESSAGE MANUALLY
const addMessage = async (req, res) => {
    try {
        const { id } = req.params;
        const { role, content } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        if (!["user", "assistant"].includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Message role must be user or assistant."
            });
        }

        if (
            typeof content !== "string" ||
            !content.trim() ||
            content.trim().length > 5000
        ) {
            return res.status(400).json({
                success: false,
                message: "Message content is required and cannot exceed 5000 characters."
            });
        }

        const conversation = await AIConversation.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        conversation.messages.push({
            role,
            content: content.trim()
        });

        await conversation.save();

        return res.status(201).json({
            success: true,
            message: "Message added successfully.",
            conversation
        });

    } catch (error) {
        console.error("Add Message Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to add message."
        });
    }
};

// SEND MESSAGE TO GEMINI AND SAVE AI REPLY
const sendMessage = async (req, res) => {
    try {
        const { id } = req.params;
        const { content } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        if (
            typeof content !== "string" ||
            !content.trim() ||
            content.trim().length > 5000
        ) {
            return res.status(400).json({
                success: false,
                message: "Message is required and cannot exceed 5000 characters."
            });
        }

        const conversation = await AIConversation.findOne({
            _id: id,
            userId: req.user.userId
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        // Save the user's message
        conversation.messages.push({
            role: "user",
            content: content.trim()
        });

        await conversation.save();

        // Send the latest 20 messages as conversation context
        const recentMessages = conversation.messages.slice(-20);

        const geminiContents = recentMessages.map((message) => ({
            role: message.role === "assistant" ? "model" : "user",
            parts: [
                {
                    text: message.content
                }
            ]
        }));

        let aiReply;

        try {
            aiReply = await generateAIResponse(geminiContents);

        } catch (error) {
            console.error("Gemini Generation Error:", error);

            return res.status(503).json({
                success: false,
                message: "Your message was saved, but SpendWise AI is temporarily unavailable. Please try again later.",
                userMessageSaved: true
            });
        }

        // Save Gemini's reply
        conversation.messages.push({
            role: "assistant",
            content: aiReply
        });

        await conversation.save();

        return res.status(200).json({
            success: true,
            message: "AI response generated successfully.",
            userMessage: conversation.messages[
                conversation.messages.length - 2
            ],
            assistantMessage: conversation.messages[
                conversation.messages.length - 1
            ],
            conversation
        });

    } catch (error) {
        console.error("Send AI Message Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to process your AI message."
        });
    }
};

// UPDATE CONVERSATION TITLE
const updateConversationTitle = async (req, res) => {
    try {
        const { id } = req.params;
        const { title } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        if (
            typeof title !== "string" ||
            !title.trim() ||
            title.trim().length > 150
        ) {
            return res.status(400).json({
                success: false,
                message: "Title is required and cannot exceed 150 characters."
            });
        }

        const conversation = await AIConversation.findOneAndUpdate(
            {
                _id: id,
                userId: req.user.userId
            },
            {
                $set: { title: title.trim() }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Conversation title updated successfully.",
            conversation
        });

    } catch (error) {
        console.error("Update Conversation Title Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update conversation title."
        });
    }
};

// DELETE CONVERSATION
const deleteConversation = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation ID."
            });
        }

        const conversation = await AIConversation.findOneAndDelete({
            _id: id,
            userId: req.user.userId
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Conversation deleted successfully."
        });

    } catch (error) {
        console.error("Delete Conversation Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete conversation."
        });
    }
};

module.exports = {
    createConversation,
    getConversations,
    getConversationById,
    addMessage,
    sendMessage,
    updateConversationTitle,
    deleteConversation
};