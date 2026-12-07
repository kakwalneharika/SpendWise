require("dotenv").config();

const { test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("../src/app");

test("GET /api/health returns 200", async () => {
    const response = await request(app).get("/api/health");

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
});

test("Unknown routes return 404", async () => {
    const response = await request(app).get("/api/test-invalid-route");

    assert.equal(response.status, 404);
    assert.equal(response.body.success, false);
});

test("Malformed JSON returns 400", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .set("Content-Type", "application/json")
        .send('{"email":');

    assert.equal(response.status, 400);
    assert.equal(response.body.message, "Invalid JSON request body.");
});