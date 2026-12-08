const mongoose = require("mongoose")
const transactionModel = require("../models/transaction.model")
const accountModel = require("../models/account.model")
const ledgerModel = require("../models/ledger.model")
const beneficiaryModel = require("../models/beneficiary.model")

class LedgerError extends Error {
    constructor(message, code) {
        super(message)
        this.name = "LedgerError"
        this.code = code
    }
}

function addDays(date, days) {
    const nextDate = new Date(date)
    nextDate.setDate(nextDate.getDate() + days)
    return nextDate
}

function addMonths(date, months) {
    const nextDate = new Date(date)
    nextDate.setMonth(nextDate.getMonth() + months)
    return nextDate
}

async function deriveFraudFlag({ userId, toAccount, amount }) {
    if (amount >= 100000) {
        return "High value transaction requires review"
    }

    const beneficiary = await beneficiaryModel.findOne({
        user: userId,
        account: toAccount
    })

    if (!beneficiary) {
        return "Transfer to a new beneficiary"
    }

    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000)
    const recentTransactions = await transactionModel.countDocuments({
        initiatedBy: userId,
        createdAt: { $gte: tenMinutesAgo },
        status: "COMPLETED"
    })

    if (recentTransactions >= 3) {
        return "Multiple transactions in a short period"
    }

    return ""
}

async function executeTransaction({
    initiatedBy,
    fromAccountId = null,
    toAccountId = null,
    amount,
    note = "",
    idempotencyKey,
    type = "TRANSFER",
    source = "MANUAL"
}) {
    if (!initiatedBy || !amount || !idempotencyKey) {
        throw new Error("initiatedBy, amount and idempotencyKey are required")
    }

    if (amount <= 0) {
        throw new Error("Amount must be greater than zero")
    }

    if (type === "TRANSFER" && (!fromAccountId || !toAccountId)) {
        throw new Error("Transfer requires both source and destination accounts")
    }

    if (type === "DEPOSIT" && !toAccountId) {
        throw new Error("Deposit requires a destination account")
    }

    if (type === "WITHDRAWAL" && !fromAccountId) {
        throw new Error("Withdrawal requires a source account")
    }

    const existingTransaction = await transactionModel.findOne({ idempotencyKey })
    if (existingTransaction) {
        return {
            transaction: existingTransaction,
            duplicate: true
        }
    }

    const fromAccount = fromAccountId
        ? await accountModel.findById(fromAccountId)
        : null
    const toAccount = toAccountId
        ? await accountModel.findById(toAccountId)
        : null

    if (fromAccountId && !fromAccount) {
        throw new Error("Source account not found")
    }

    if (toAccountId && !toAccount) {
        throw new Error("Destination account not found")
    }

    if (fromAccount && fromAccount.status !== "ACTIVE") {
        throw new Error("Source account must be active")
    }

    if (toAccount && toAccount.status !== "ACTIVE") {
        throw new Error("Destination account must be active")
    }

    const flagReason = type === "TRANSFER"
        ? await deriveFraudFlag({
            userId: initiatedBy,
            toAccount: toAccountId,
            amount
        })
        : ""

    try {
        // connection.transaction retries on transient errors such as write conflicts, so a
        // losing concurrent debit runs again and sees the winner's ledger entries.
        const transaction = await mongoose.connection.transaction(async (session) => {
            if (fromAccountId) {
                // Serialise debits on this account (see ledgerVersion on the account model)
                await accountModel.updateOne(
                    { _id: fromAccountId },
                    { $inc: { ledgerVersion: 1 } },
                    { session }
                )

                const balance = await fromAccount.getBalance(session)
                if (balance < amount) {
                    throw new Error(`Insufficient balance. Current balance is ${balance}. Requested amount is ${amount}`)
                }
            }

            const created = (await transactionModel.create([ {
                initiatedBy,
                fromAccount: fromAccountId,
                toAccount: toAccountId,
                amount,
                note,
                type,
                source,
                idempotencyKey,
                status: "PENDING",
                flagged: Boolean(flagReason),
                flagReason
            } ], { session }))[ 0 ]

            if (fromAccountId) {
                await ledgerModel.create([ {
                    account: fromAccountId,
                    amount,
                    transaction: created._id,
                    type: "DEBIT"
                } ], { session })
            }

            if (toAccountId) {
                await ledgerModel.create([ {
                    account: toAccountId,
                    amount,
                    transaction: created._id,
                    type: "CREDIT"
                } ], { session })
            }

            created.status = "COMPLETED"
            await created.save({ session })

            return created
        })

        return {
            transaction,
            duplicate: false
        }
    } catch (error) {
        // Two requests with the same idempotency key raced past the earlier lookup; the unique
        // index let only one win, so return the winner's result.
        if (error.code === 11000) {
            const winner = await transactionModel.findOne({ idempotencyKey })
            if (winner) {
                return {
                    transaction: winner,
                    duplicate: true
                }
            }
        }

        throw error
    }
}

/**
 * Completes a transfer that is waiting for OTP confirmation (status PENDING_OTP).
 * Runs the status change, balance check and ledger writes in one database transaction, so a
 * transfer cannot be confirmed twice or overdraw the source account. Throws LedgerError.
 */
async function confirmPendingTransfer({ transactionId, initiatedBy }) {
    return mongoose.connection.transaction(async (session) => {
        const pending = await transactionModel.findOneAndUpdate(
            { _id: transactionId, initiatedBy, status: "PENDING_OTP" },
            { status: "PENDING" },
            { session, returnDocument: "after" }
        )

        if (!pending) {
            throw new LedgerError("Transaction not found or already verified", "NOT_PENDING")
        }

        const fromAccount = await accountModel.findById(pending.fromAccount).session(session)
        const toAccount = await accountModel.findById(pending.toAccount).session(session)

        if (!fromAccount || !toAccount) {
            throw new LedgerError("Source or destination account not found", "ACCOUNT_NOT_FOUND")
        }

        if (fromAccount.status !== "ACTIVE" || toAccount.status !== "ACTIVE") {
            throw new LedgerError("Accounts must be active to complete transfer", "ACCOUNT_INACTIVE")
        }

        await accountModel.updateOne(
            { _id: fromAccount._id },
            { $inc: { ledgerVersion: 1 } },
            { session }
        )

        const balance = await fromAccount.getBalance(session)
        if (balance < pending.amount) {
            throw new LedgerError("Insufficient balance to complete transaction", "INSUFFICIENT_FUNDS")
        }

        await ledgerModel.create([ {
            account: fromAccount._id,
            amount: pending.amount,
            transaction: pending._id,
            type: "DEBIT"
        } ], { session })

        await ledgerModel.create([ {
            account: toAccount._id,
            amount: pending.amount,
            transaction: pending._id,
            type: "CREDIT"
        } ], { session })

        pending.status = "COMPLETED"
        await pending.save({ session })

        return pending
    })
}

function computeNextRunAt(currentDate, frequency) {
    if (frequency === "WEEKLY") {
        return addDays(currentDate, 7)
    }

    if (frequency === "MONTHLY") {
        return addMonths(currentDate, 1)
    }

    return null
}

module.exports = {
    LedgerError,
    executeTransaction,
    confirmPendingTransfer,
    computeNextRunAt
}
