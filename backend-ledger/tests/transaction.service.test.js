const mongoose = require("mongoose")
const { executeTransaction } = require("../src/services/transaction.service")
const ledgerModel = require("../src/models/ledger.model")
const transactionModel = require("../src/models/transaction.model")
const beneficiaryModel = require("../src/models/beneficiary.model")
const { connectTestDb, clearTestDb, disconnectTestDb } = require("./helpers/db")
const { uniqueKey, createUser, createAccount, createFundedUser } = require("./helpers/factories")

beforeAll(connectTestDb)
beforeEach(clearTestDb)
afterAll(disconnectTestDb)

const transfer = (user, from, to, amount, extra = {}) =>
    executeTransaction({
        initiatedBy: user._id,
        fromAccountId: from._id,
        toAccountId: to._id,
        amount,
        idempotencyKey: uniqueKey(),
        ...extra
    })

describe("executeTransaction: transfers", () => {
    it("moves money between two accounts and records matching ledger entries", async () => {
        const { user, account: from } = await createFundedUser(500)
        const to = await createAccount(await createUser())

        const { transaction, duplicate } = await transfer(user, from, to, 120)

        expect(duplicate).toBe(false)
        expect(transaction.status).toBe("COMPLETED")
        expect(await from.getBalance()).toBe(380)
        expect(await to.getBalance()).toBe(120)

        const entries = await ledgerModel.find({ transaction: transaction._id })
        expect(entries.map((entry) => entry.type).sort()).toEqual([ "CREDIT", "DEBIT" ])
        expect(entries.every((entry) => entry.amount === 120)).toBe(true)
    })

    it("allows spending the exact balance", async () => {
        const { user, account: from } = await createFundedUser(75)
        const to = await createAccount(await createUser())

        await transfer(user, from, to, 75)

        expect(await from.getBalance()).toBe(0)
        expect(await to.getBalance()).toBe(75)
    })

    it("rejects a transfer larger than the balance and writes nothing", async () => {
        const { user, account: from } = await createFundedUser(50)
        const to = await createAccount(await createUser())

        await expect(transfer(user, from, to, 50.01)).rejects.toThrow(/Insufficient balance/)

        expect(await from.getBalance()).toBe(50)
        expect(await to.getBalance()).toBe(0)
        // only the seeding deposit exists
        expect(await transactionModel.countDocuments()).toBe(1)
    })

    it.each([ "FROZEN", "CLOSED" ])("rejects a %s source account", async (status) => {
        const { user, account: from } = await createFundedUser(100)
        const to = await createAccount(await createUser())
        await from.updateOne({ status })

        await expect(transfer(user, from, to, 10)).rejects.toThrow(/Source account must be active/)
    })

    it("rejects an inactive destination account", async () => {
        const { user, account: from } = await createFundedUser(100)
        const to = await createAccount(await createUser(), { status: "FROZEN" })

        await expect(transfer(user, from, to, 10)).rejects.toThrow(/Destination account must be active/)
    })

    it("rejects unknown accounts", async () => {
        const { user, account: from } = await createFundedUser(100)

        await expect(
            executeTransaction({
                initiatedBy: user._id,
                fromAccountId: from._id,
                toAccountId: new mongoose.Types.ObjectId(),
                amount: 10,
                idempotencyKey: uniqueKey()
            })
        ).rejects.toThrow(/Destination account not found/)
    })

    it("requires both accounts for a transfer", async () => {
        const { user, account: from } = await createFundedUser(100)

        await expect(
            executeTransaction({
                initiatedBy: user._id,
                fromAccountId: from._id,
                amount: 10,
                idempotencyKey: uniqueKey()
            })
        ).rejects.toThrow(/both source and destination/)
    })
})

describe("executeTransaction: deposits and withdrawals", () => {
    it("credits an account on deposit", async () => {
        const user = await createUser()
        const account = await createAccount(user)

        await executeTransaction({
            initiatedBy: user._id,
            toAccountId: account._id,
            amount: 250.5,
            idempotencyKey: uniqueKey(),
            type: "DEPOSIT"
        })

        expect(await account.getBalance()).toBe(250.5)
    })

    it("debits an account on withdrawal and refuses to overdraw", async () => {
        const { user, account } = await createFundedUser(100)

        await executeTransaction({
            initiatedBy: user._id,
            fromAccountId: account._id,
            amount: 40,
            idempotencyKey: uniqueKey(),
            type: "WITHDRAWAL"
        })
        expect(await account.getBalance()).toBe(60)

        await expect(
            executeTransaction({
                initiatedBy: user._id,
                fromAccountId: account._id,
                amount: 60.01,
                idempotencyKey: uniqueKey(),
                type: "WITHDRAWAL"
            })
        ).rejects.toThrow(/Insufficient balance/)
        expect(await account.getBalance()).toBe(60)
    })

    it("requires the right account for each type", async () => {
        const { user, account } = await createFundedUser(0)

        await expect(
            executeTransaction({ initiatedBy: user._id, amount: 5, idempotencyKey: uniqueKey(), type: "DEPOSIT" })
        ).rejects.toThrow(/Deposit requires a destination account/)

        await expect(
            executeTransaction({ initiatedBy: user._id, amount: 5, idempotencyKey: uniqueKey(), type: "WITHDRAWAL" })
        ).rejects.toThrow(/Withdrawal requires a source account/)

        await expect(
            executeTransaction({ initiatedBy: user._id, toAccountId: account._id, amount: 5, type: "DEPOSIT" })
        ).rejects.toThrow(/idempotencyKey/)
    })

    it.each([ 0, -10 ])("rejects an amount of %s", async (amount) => {
        const { user, account } = await createFundedUser(100)

        await expect(
            executeTransaction({
                initiatedBy: user._id,
                toAccountId: account._id,
                amount,
                idempotencyKey: uniqueKey(),
                type: "DEPOSIT"
            })
        ).rejects.toThrow()
    })
})

describe("executeTransaction: fraud flags", () => {
    it("flags a transfer to a beneficiary the user has not saved", async () => {
        const { user, account: from } = await createFundedUser(1000)
        const to = await createAccount(await createUser())

        const { transaction } = await transfer(user, from, to, 10)

        expect(transaction.flagged).toBe(true)
        expect(transaction.flagReason).toMatch(/new beneficiary/i)
    })

    it("does not flag a small transfer to a saved beneficiary", async () => {
        const { user, account: from } = await createFundedUser(1000)
        const to = await createAccount(await createUser())
        await beneficiaryModel.create({ user: user._id, account: to._id, nickname: "Friend" })

        const { transaction } = await transfer(user, from, to, 10)

        expect(transaction.flagged).toBe(false)
        expect(transaction.flagReason).toBe("")
    })

    it("flags high-value transfers even to saved beneficiaries", async () => {
        const { user, account: from } = await createFundedUser(500000)
        const to = await createAccount(await createUser())
        await beneficiaryModel.create({ user: user._id, account: to._id, nickname: "Landlord" })

        const { transaction } = await transfer(user, from, to, 100000)

        expect(transaction.flagged).toBe(true)
        expect(transaction.flagReason).toMatch(/High value/)
    })

    it("flags the fourth completed transfer within ten minutes", async () => {
        const { user, account: from } = await createFundedUser(1000)
        const to = await createAccount(await createUser())
        await beneficiaryModel.create({ user: user._id, account: to._id, nickname: "Friend" })

        // the funding deposit already counts as one recent completed transaction
        await transfer(user, from, to, 1)
        await transfer(user, from, to, 1)
        const { transaction } = await transfer(user, from, to, 1)

        expect(transaction.flagged).toBe(true)
        expect(transaction.flagReason).toMatch(/short period/)
    })
})
