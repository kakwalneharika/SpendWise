const dotenv = require("dotenv");
dotenv.config();

const app = require("./src/app");
const connectDB = require("./src/config/db");

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
    try {
        // Validate essential security configuration
        if (
            !process.env.JWT_SECRET ||
            process.env.JWT_SECRET.length < 32
        ) {
            throw new Error(
                "JWT_SECRET is missing or too short. Use a secret of at least 32 characters."
            );
        }

        if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
            throw new Error("Invalid server PORT configuration.");
        }

        await connectDB();

        app.listen(PORT, () => {
            console.log(`SpendWise server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("SpendWise startup failed:", error.message);
        process.exit(1);
    }
};

startServer();