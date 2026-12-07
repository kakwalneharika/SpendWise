const { GoogleGenAI } = require("@google/genai");

if (!process.env.AI_API_KEY) {
    throw new Error("AI_API_KEY is missing from environment variables.");
}

const ai = new GoogleGenAI({
    apiKey: process.env.AI_API_KEY
});

const generateAIResponse = async (contents) => {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents,
            config: {
                systemInstruction:
                    "You are SpendWise AI, a helpful personal finance assistant. Give clear, practical and responsible financial information. Use INR when relevant. Do not claim to be a certified financial advisor. Never invent the user's financial data."
            }
        });

        const text = response.text;

        if (!text || !text.trim()) {
            throw new Error("Gemini returned an empty response.");
        }

        return text.trim();

    } catch (error) {
        // Keep technical details in the server terminal only.
        console.error("Gemini service error:", error.message);

        throw new Error("AI service is temporarily unavailable.");
    }
};

module.exports = {
    generateAIResponse
};