const User = require("./user.model");
const Category = require("./category.model");
const Transaction = require("./transaction.model");
const Budget = require("./budget.model");
const SavingsGoal = require("./savingsGoal.model");
const SavingsContribution = require("./savingsContribution.model");
const Subscription = require("./subscription.model");
const Bill = require("./bill.model");
const BillPayment = require("./billPayment.model");
const Loan = require("./loan.model");
const LoanRepayment = require("./loanRepayment.model");
const Asset = require("./asset.model");
const Liability = require("./liability.model");
const Notification = require("./notification.model");
const Receipt = require("./receipt.model");
const AIConversation = require("./aiConversation.model");

module.exports = {
    User,
    Category,
    Transaction,
    Budget,
    SavingsGoal,
    SavingsContribution,
    Subscription,
    Bill,
    BillPayment,
    Loan,
    LoanRepayment,
    Asset,
    Liability,
    Notification,
    Receipt,
    AIConversation
};