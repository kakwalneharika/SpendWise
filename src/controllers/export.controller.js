const Transaction = require("../models/transaction.model");

const exportTransactions = async (req, res) => {
    try {
        const userId = req.user.userId;

        const transactions = await Transaction.find({ userId })
            .select("type amount title paymentMethod transactionDate notes")
            .sort({ transactionDate: -1 })
            .lean();

        const headers = [
            "Type",
            "Amount (INR)",
            "Title",
            "Payment Method",
            "Transaction Date",
            "Notes"
        ];

        const escapeCSV = (value) => {
            if (value === null || value === undefined) return "";

            let text = String(value);

            // Prevent spreadsheet formula injection
            if (/^[\s]*[=+\-@]/.test(text)) {
                text = "'" + text;
            }

            return `"${text.replace(/"/g, '""')}"`;
        };

        const rows = transactions.map((transaction) => [
            transaction.type,
            (transaction.amount / 100).toFixed(2),
            transaction.title,
            transaction.paymentMethod,
            transaction.transactionDate
                ? new Date(transaction.transactionDate).toISOString().split("T")[0]
                : "",
            transaction.notes
        ]);

        const csv = [
            headers.map(escapeCSV).join(","),
            ...rows.map((row) => row.map(escapeCSV).join(","))
        ].join("\r\n");

        const filename = `spendwise-transactions-${new Date().toISOString().split("T")[0]}.csv`;

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${filename}"`
        );

        return res.status(200).send("\uFEFF" + csv);

    } catch (error) {
        console.error("Export Transactions Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to export transactions."
        });
    }
};

module.exports = {
    exportTransactions
};