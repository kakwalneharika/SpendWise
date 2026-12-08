require("dotenv").config();

process.env.JWT_SECRET =
    "spendwise-automated-test-secret-at-least-32-characters";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

const app = require("../src/app");
const User = require("../src/models/user.model");

let mongoServer;

const testEmail = "auth.test@spendwise.com";
const testPassword = "SecureTest@123";

before(async () => {
    mongoServer = await MongoMemoryServer.create();

    await mongoose.connect(mongoServer.getUri(), {
        dbName: "spendwise_auth_tests"
    });
});

after(async () => {
    await mongoose.disconnect();

    if (mongoServer) {
        await mongoServer.stop();
    }
});

test("Authentication tests", async (t) => {

    await t.test("Register a new user successfully", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                fullName: "SpendWise Test",
                email: testEmail,
                password: testPassword
            });

        assert.equal(response.status, 201);
        assert.equal(response.body.success, true);
        assert.equal(response.body.user.email, testEmail);
    });

    await t.test("Store password as a bcrypt hash", async () => {
        const user = await User.findOne({
            email: testEmail
        }).select("+passwordHash");

        assert.ok(user);
        assert.notEqual(user.passwordHash, testPassword);
        assert.match(user.passwordHash, /^\$2[aby]\$/);
    });

    await t.test("Reject duplicate email registration", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                fullName: "Duplicate User",
                email: testEmail,
                password: testPassword
            });

        assert.equal(response.status, 409);
    });

    await t.test("Login successfully with correct credentials", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: testEmail,
                password: testPassword
            });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.ok(response.body.token);
    });

    await t.test("Reject incorrect password", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: testEmail,
                password: "WrongPassword@123"
            });

        assert.equal(response.status, 401);
    });

    await t.test("Reject invalid registration input", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                fullName: "A",
                email: "invalid-email",
                password: "123"
            });

        assert.equal(response.status, 400);
    });
});
