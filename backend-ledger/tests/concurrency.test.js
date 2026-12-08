const { executeTransaction } = require("../src/services/transaction.service")
const ledgerModel = require("../src/models/ledger.model")
const transactionModel = require("../src/models/transaction.model")
const { connectTestDb, clearTestDb, disconnectTestDb } = require("./helpers/db")
const { uniqueKey, createUser, createAccount, createFundedUser } = require("./helpers/factories")

beforeAll(connectTestDb)
beforeEach(clearTestDb)
afterAll(disconnectTestDb)

const settle = (promises) => Promise.allSettled(promises)
const fulfilled = (results) => results.filter((result) => result.status === "fulfilled")
const rejected = (results) => results.filter((result) => result.status === "rejected")

describe("concurrent debits", () => {
    it("five simultaneous 60-unit transfers from a 100-unit balance: exactly one succeeds", async () => {
        const { user, account: from } = await createFundedUser(100)
        const to = await createAccount(await createUser())

        const results = await settle(
            Array.from({ length: 5 }, () =>
                executeTransaction({ initiatedBy: user._id, fromAccountId: from._id, toAccountId: to._id, amount: 60, idempotencyKey: uniqueKey() })
            )
        )

        expect(fulfilled(results)).toHaveLength(1)
        expect(rejected(results)).toHaveLength(4)
        rejected(results).forEach((result) => expect(result.reason.message).toMatch(/Insufficient balance/))
        expect(await from.getBalance()).toBe(40)
        expect(await to.getBalance()).toBe(60)
    })

    it("never lets the balance go negative under a burst of mixed transfers and withdrawals", async () => {
        const { user, account } = await createFundedUser(500)
        const other = await createAccount(await createUser())

        const jobs = Array.from({ length: 30 }, (_, index) =>
            index % 2 === 0
                ? executeTransaction({ initiatedBy: user._id, fromAccountId: account._id, toAccountId: other._id, amount: 70, idempotencyKey: uniqueKey() })
                : executeTransaction({ initiatedBy: user._id, fromAccountId: account._id, amount: 30, idempotencyKey: uniqueKey(), type: "WITHDRAWAL" })
        )
        const results = await settle(jobs)

        const balance = await account.getBalance()
        expect(balance).toBeGreaterThanOrEqual(0)

        // Money in the ledger must match what the successful calls actually moved
        const completed = await transactionModel.find({ status: "COMPLETED", type: { $ne: "DEPOSIT" } })
        const spent = completed.reduce((sum, transaction) => sum + transaction.amount, 0)
        expect(balance).toBe(500 - spent)
        expect(completed).toHaveLength(fulfilled(results).length)
        expect(await other.getBalance()).toBe(completed.filter((t) => t.type === "TRANSFER").length * 70)
    })

    it("debits on different accounts do not block each other", async () => {
        const first = await createFundedUser(100)
        const second = await createFundedUser(100)
        const sink = await createAccount(await createUser())

        const results = await settle([
            executeTransaction({ initiatedBy: first.user._id, fromAccountId: first.account._id, toAccountId: sink._id, amount: 100, idempotencyKey: uniqueKey() }),
            executeTransaction({ initiatedBy: second.user._id, fromAccountId: second.account._id, toAccountId: sink._id, amount: 100, idempotencyKey: uniqueKey() })
        ])

        expect(fulfilled(results)).toHaveLength(2)
        expect(await sink.getBalance()).toBe(200)
    })

    it("concurrent credits to one account are all applied", async () => {
        const user = await createUser()
        const account = await createAccount(user)

        await Promise.all(
            Array.from({ length: 10 }, () =>
                executeTransaction({ initiatedBy: user._id, toAccountId: account._id, amount: 10, idempotencyKey: uniqueKey(), type: "DEPOSIT" })
            )
        )

        expect(await account.getBalance()).toBe(100)
        expect(await ledgerModel.countDocuments({ account: account._id, type: "CREDIT" })).toBe(10)
    })
})
