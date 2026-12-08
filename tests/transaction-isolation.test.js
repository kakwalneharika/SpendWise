require("dotenv").config();

process.env.JWT_SECRET =
    "spendwise-isolation-test-secret-at-least-32-characters";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

const app = require("../src/app");
const User = require("../src/models/user.model");
const Category = require("../src/models/category.model");
const Transaction = require("../src/models/transaction.model");

let mongoServer;

before(async () => {
    mongoServer = await MongoMemoryServer.create();

    await mongoose.connect(mongoServer.getUri(), {
        dbName: "spendwise_isolation_tests"
    });
});

after(async () => {
    await mongoose.disconnect();

    if (mongoServer) {
        await mongoServer.stop();
    }
});

test("Transaction data isolation between two users", async () => {
    const userA = await User.create({
        fullName: "User A",
        email: "usera@spendwise.test",
        passwordHash: "test-password-hash"
    });

    const userB = await User.create({
        fullName: "User B",
        email: "userb@spendwise.test",
        passwordHash: "test-password-hash"
    });

    const categoryA = await Category.create({
        userId: userA._id,
        name: "User A Food",
        type: "expense"
    });

    const transaction = await Transaction.create({
        userId: userA._id,
        type: "expense",
        amount: 25000,
        categoryId: categoryA._id,
        title: "User A lunch",
        transactionDate: new Date("2026-12-08")
    });

    const tokenA = jwt.sign(
        { userId: userA._id.toString() },
        process.env.JWT_SECRET,
        { algorithm: "HS256", expiresIn: "1h" }
    );

    const tokenB = jwt.sign(
        { userId: userB._id.toString() },
        process.env.JWT_SECRET,
        { algorithm: "HS256", expiresIn: "1h" }
    );

    await test("User A can retrieve their own transaction", async () => {
        const response = await request(app)
            .get(`/api/transactions/${transaction._id}`)
            .set("Authorization", `Bearer ${tokenA}`);

        assert.equal(response.status, 200);
    });

    await test("User B cannot see User A's transaction in their list", async () => {
        const response = await request(app)
            .get("/api/transactions")
            .set("Authorization", `Bearer ${tokenB}`);

        assert.equal(response.status, 200);

        const responseText = JSON.stringify(response.body);

        assert.equal(
            responseText.includes(transaction._id.toString()),
            false
        );
    });

    await test("User B cannot retrieve User A's transaction", async () => {
        const response = await request(app)
            .get(`/api/transactions/${transaction._id}`)
            .set("Authorization", `Bearer ${tokenB}`);

        assert.equal(response.status, 404);
    });

    await test("User B cannot update User A's transaction", async () => {
        const response = await request(app)
            .put(`/api/transactions/${transaction._id}`)
            .set("Authorization", `Bearer ${tokenB}`)
            .send({ title: "Unauthorized update" });

        assert.equal(response.status, 404);

        const unchanged = await Transaction.findById(transaction._id);
        assert.equal(unchanged.title, "User A lunch");
    });

    await test("User B cannot delete User A's transaction", async () => {
        const response = await request(app)
            .delete(`/api/transactions/${transaction._id}`)
            .set("Authorization", `Bearer ${tokenB}`);

        assert.equal(response.status, 404);

        const stillExists = await Transaction.findById(transaction._id);
        assert.ok(stillExists);
    });
});
