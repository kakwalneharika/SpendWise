require("dotenv").config();

process.env.JWT_SECRET =
    "spendwise-security-test-secret-at-least-32-characters";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("../src/app");

test("Protected route security", async (t) => {
    await t.test("Reject access without authentication token", async () => {
        const response = await request(app)
            .get("/api/users/me");

        assert.equal(response.status, 401);
    });

    await t.test("Reject invalid authentication token", async () => {
        const response = await request(app)
            .get("/api/users/me")
            .set("Authorization", "Bearer invalid.token.value");

        assert.equal(response.status, 401);
    });
});
