const { executeTransaction } = require("../src/services/transaction.service")
const ledgerModel = require("../src/models/ledger.model")
const transactionModel = require("../src/models/transaction.model")
const { connectTestDb, clearTestDb, disconnectTestDb } = require("./helpers/db")
const { uniqueKey, createUser, createAccount, createFundedUser } = require("./helpers/factories")

beforeAll(connectTestDb)
beforeEach(clearTestDb)
afterAll(disconnectTestDb)

describe("idempotency", () => {
    it("replaying the same key returns the original transaction and moves money once", async () => {
        const { user, account: from } = await createFundedUser(300)
        const to = await createAccount(await createUser())
        const idempotencyKey = uniqueKey()
        const args = {
            initiatedBy: user._id,
            fromAccountId: from._id,
            toAccountId: to._id,
            amount: 100,
            idempotencyKey
        }

        const first = await executeTransaction(args)
        const second = await executeTransaction(args)

        expect(first.duplicate).toBe(false)
        expect(second.duplicate).toBe(true)
        expect(String(second.transaction._id)).toBe(String(first.transaction._id))
        expect(await from.getBalance()).toBe(200)
        expect(await to.getBalance()).toBe(100)
        expect(await transactionModel.countDocuments({ idempotencyKey })).toBe(1)
    })

    it("treats simultaneous requests with one key as a single payment", async () => {
        const { user, account: from } = await createFundedUser(1000)
        const to = await createAccount(await createUser())
        const idempotencyKey = uniqueKey()

        const results = await Promise.all(
            Array.from({ length: 5 }, () =>
                executeTransaction({
                    initiatedBy: user._id,
                    fromAccountId: from._id,
                    toAccountId: to._id,
                    amount: 100,
                    idempotencyKey
                })
            )
        )

        expect(results.filter((result) => !result.duplicate)).toHaveLength(1)
        expect(await from.getBalance()).toBe(900)
        expect(await to.getBalance()).toBe(100)
    })
})

describe("ledger invariants", () => {
    it("keeps total credits equal to total debits plus deposits minus withdrawals", async () => {
        const { user, account: a } = await createFundedUser(1000)
        const b = await createAccount(await createUser())
        const c = await createAccount(await createUser())

        await executeTransaction({ initiatedBy: user._id, fromAccountId: a._id, toAccountId: b._id, amount: 250, idempotencyKey: uniqueKey() })
        await executeTransaction({ initiatedBy: user._id, fromAccountId: a._id, toAccountId: c._id, amount: 125.25, idempotencyKey: uniqueKey() })
        await executeTransaction({ initiatedBy: user._id, fromAccountId: a._id, amount: 50, idempotencyKey: uniqueKey(), type: "WITHDRAWAL" })

        const balances = await Promise.all([ a, b, c ].map((account) => account.getBalance()))

        // 1000 deposited, 50 withdrawn, everything else only moved between accounts
        expect(balances.reduce((sum, value) => sum + value, 0)).toBeCloseTo(950, 2)
        expect(balances).toEqual([ 574.75, 250, 125.25 ])
    })

    it("every completed transfer has exactly one debit and one credit of the same amount", async () => {
        const { user, account: from } = await createFundedUser(500)
        const to = await createAccount(await createUser())

        for (const amount of [ 10, 20.5, 30 ]) {
            await executeTransaction({ initiatedBy: user._id, fromAccountId: from._id, toAccountId: to._id, amount, idempotencyKey: uniqueKey() })
        }

        const transfers = await transactionModel.find({ type: "TRANSFER", status: "COMPLETED" })
        expect(transfers).toHaveLength(3)

        for (const transaction of transfers) {
            const entries = await ledgerModel.find({ transaction: transaction._id })
            expect(entries.map((entry) => entry.type).sort()).toEqual([ "CREDIT", "DEBIT" ])
            expect(new Set(entries.map((entry) => entry.amount))).toEqual(new Set([ transaction.amount ]))
        }
    })

    it("a failed transfer leaves no pending transaction or ledger entry behind", async () => {
        const { user, account: from } = await createFundedUser(10)
        const to = await createAccount(await createUser())
        const entriesBefore = await ledgerModel.countDocuments()

        await expect(
            executeTransaction({ initiatedBy: user._id, fromAccountId: from._id, toAccountId: to._id, amount: 999, idempotencyKey: uniqueKey() })
        ).rejects.toThrow()

        expect(await ledgerModel.countDocuments()).toBe(entriesBefore)
        expect(await transactionModel.countDocuments({ status: { $ne: "COMPLETED" } })).toBe(0)
    })

    it("rolls back the whole transaction if a ledger write fails midway", async () => {
        const { user, account: from } = await createFundedUser(100)
        const to = await createAccount(await createUser())
        const entriesBefore = await ledgerModel.countDocuments()
        const transactionsBefore = await transactionModel.countDocuments()

        // Make the credit leg fail after the debit leg has been written
        const original = ledgerModel.create.bind(ledgerModel)
        let calls = 0
        const spy = jest.spyOn(ledgerModel, "create").mockImplementation((...args) => {
            calls += 1
            if (calls === 2) throw new Error("simulated crash while writing the credit leg")
            return original(...args)
        })

        await expect(
            executeTransaction({ initiatedBy: user._id, fromAccountId: from._id, toAccountId: to._id, amount: 40, idempotencyKey: uniqueKey() })
        ).rejects.toThrow(/simulated crash/)
        spy.mockRestore()

        expect(await ledgerModel.countDocuments()).toBe(entriesBefore)
        expect(await transactionModel.countDocuments()).toBe(transactionsBefore)
        expect(await from.getBalance()).toBe(100)
        expect(await to.getBalance()).toBe(0)
    })
})
