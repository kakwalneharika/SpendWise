const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

// Verify User Authentication
const protect = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (
            typeof authHeader !== "string" ||
            !authHeader.startsWith("Bearer ")
        ) {
            return res.status(401).json({
                success: false,
                message: "Authentication required. Please log in."
            });
        }

        const token = authHeader.slice(7).trim();

        if (!token || token.split(".").length !== 3) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired authentication token."
            });
        }

        if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
            console.error("JWT_SECRET is missing.");
            return res.status(500).json({
                success: false,
                message: "Authentication service is unavailable."
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        if (
            !decoded ||
            typeof decoded.userId !== "string" ||
            !mongoose.isValidObjectId(decoded.userId)
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token."
            });
        }

        req.user = {
            userId: decoded.userId
        };

        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired authentication token."
        });
    }
};

module.exports = { protect };