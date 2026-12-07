const mongoose = require("mongoose");

const aiConversationSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        title: {
            type: String,
            trim: true,
            maxlength: 150,
            default: "New Conversation"
        },

        messages: [
            {
                role: {
                    type: String,
                    required: true,
                    enum: ["user", "assistant"]
                },

                content: {
                    type: String,
                    required: true,
                    maxlength: 5000
                },

                sentAt: {
                    type: Date,
                    default: Date.now
                }
            }
        ]
    },
    {
        timestamps: true
    }
);

aiConversationSchema.index({ userId: 1, updatedAt: -1 });

const AIConversation = mongoose.model(
    "AIConversation",
    aiConversationSchema,
    "aiConversations"
);

module.exports = AIConversation;