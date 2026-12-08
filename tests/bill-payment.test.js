require("dotenv").config();

process.env.JWT_SECRET =
    "spendwise-automated-test-secret-at-least-32-characters";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

const app = require("../src/app");
const Bill = require("../src/models/bill.model");
const BillPayment = require("../src/models/billPayment.model");

let mongoServer;
let userAToken;
let userBToken;

const password = "SecureTest@123";

const registerAndLogin = async (email, fullName) => {
    const registration = await request(app)
        .post("/api/auth/register")
        .send({
            fullName,
            email,
            password
        });

    assert.equal(registration.status, 201);

    const login = await request(app)
        .post("/api/auth/login")
        .send({
            email,
            password
        });

    assert.equal(login.status, 200);
    assert.ok(login.body.token);

    return login.body.token;
};

const createBill = async (token, title, amount = 100) => {
    const response = await request(app)
        .post("/api/bills")
        .set("Authorization", `Bearer ${token}`)
        .send({
            title,
            amount,
            dueDate: "2027-01-31"
        });

    assert.equal(response.status, 201);

    return response.body.bill;
};

before(async () => {
    mongoServer = await MongoMemoryServer.create();

    await mongoose.connect(mongoServer.getUri(), {
        dbName: "spendwise_bill_payment_tests"
    });

    userAToken = await registerAndLogin(
        "bill.user.a@spendwise.com",
        "Bill User A"
    );

    userBToken = await registerAndLogin(
        "bill.user.b@spendwise.com",
        "Bill User B"
    );
});

after(async () => {
    await mongoose.disconnect();

    if (mongoServer) {
        await mongoServer.stop();
    }
});

test("Bill payment tests", async (t) => {

    await t.test("Record a valid bill payment and update balance", async () => {
        const bill = await createBill(
            userAToken,
            "Electricity Bill",
            100
        );

        const response = await request(app)
            .post(`/api/bills/${bill._id}/payments`)
            .set("Authorization", `Bearer ${userAToken}`)
            .send({
                amount: 30,
                paymentDate: "2026-12-08",
                notes: "First payment"
            });

        assert.equal(response.status, 201);
        assert.equal(response.body.success, true);
        assert.equal(response.body.payment.amount, 3000);
        assert.equal(response.body.bill.paidAmount, 3000);
        assert.equal(response.body.bill.balanceDue, 7000);
        assert.equal(response.body.bill.status, "partial");
    });

    await t.test("Retrieve bill payment history", async () => {
        const bill = await Bill.findOne({
            title: "Electricity Bill"
        });

        const response = await request(app)
            .get(`/api/bills/${bill._id}/payments`)
            .set("Authorization", `Bearer ${userAToken}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.count, 1);
        assert.equal(response.body.totalPaid, 3000);
    });

    await t.test("Delete payment and restore bill balance", async () => {
        const bill = await Bill.findOne({
            title: "Electricity Bill"
        });

        const payment = await BillPayment.findOne({
            billId: bill._id
        });

        const response = await request(app)
            .delete(
                `/api/bills/${bill._id}/payments/${payment._id}`
            )
            .set("Authorization", `Bearer ${userAToken}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.bill.paidAmount, 0);
        assert.equal(response.body.bill.balanceDue, 10000);
        assert.equal(response.body.bill.status, "unpaid");

        const deletedPayment = await BillPayment.findById(payment._id);

        assert.equal(deletedPayment, null);
    });

    await t.test("Reject payment exceeding remaining balance", async () => {
        const bill = await createBill(
            userAToken,
            "Internet Bill",
            100
        );

        const response = await request(app)
            .post(`/api/bills/${bill._id}/payments`)
            .set("Authorization", `Bearer ${userAToken}`)
            .send({
                amount: 100.01
            });

        assert.equal(response.status, 400);

        const unchangedBill = await Bill.findById(bill._id);

        assert.equal(unchangedBill.paidAmount, 0);
        assert.equal(unchangedBill.balanceDue, 10000);
    });

    await t.test("Reject payment on a cancelled bill", async () => {
        const bill = await createBill(
            userAToken,
            "Cancelled Bill",
            100
        );

        const cancelResponse = await request(app)
            .put(`/api/bills/${bill._id}`)
            .set("Authorization", `Bearer ${userAToken}`)
            .send({
                status: "cancelled"
            });

        assert.equal(cancelResponse.status, 200);

        const paymentResponse = await request(app)
            .post(`/api/bills/${bill._id}/payments`)
            .set("Authorization", `Bearer ${userAToken}`)
            .send({
                amount: 20
            });

        assert.equal(paymentResponse.status, 400);
    });

    await t.test("Prevent another user from viewing bill payments", async () => {
        const bill = await createBill(
            userAToken,
            "Private Bill",
            100
        );

        const response = await request(app)
            .get(`/api/bills/${bill._id}/payments`)
            .set("Authorization", `Bearer ${userBToken}`);

        assert.equal(response.status, 404);
    });

    await t.test("Prevent another user from deleting bill payments", async () => {
        const bill = await createBill(
            userAToken,
            "Protected Bill",
            100
        );

        const paymentResponse = await request(app)
            .post(`/api/bills/${bill._id}/payments`)
            .set("Authorization", `Bearer ${userAToken}`)
            .send({
                amount: 25
            });

        assert.equal(paymentResponse.status, 201);

        const paymentId = paymentResponse.body.payment._id;

        const deleteResponse = await request(app)
            .delete(
                `/api/bills/${bill._id}/payments/${paymentId}`
            )
            .set("Authorization", `Bearer ${userBToken}`);

        assert.equal(deleteResponse.status, 404);

        const paymentStillExists = await BillPayment.findById(paymentId);

        assert.ok(paymentStillExists);
    });
});