const mongoose = require("mongoose");
const models = require("./src/models");

async function setupIndexes() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB connected.");

        for (const [name, Model] of Object.entries(models)) {
            await Model.createIndexes();
            console.log(`✓ ${name}: indexes created/verified`);
        }

        console.log("\nAll model indexes processed successfully.");

    } catch (error) {
        console.error("Index setup failed:", error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
}

require("dotenv").config();
setupIndexes();