const ledgerModel = require("../src/models/ledger.model")
const { connectTestDb, clearTestDb, disconnectTestDb } = require("./helpers/db")
const { createFundedUser } = require("./helpers/factories")

beforeAll(connectTestDb)
beforeEach(clearTestDb)
afterAll(disconnectTestDb)

describe("ledger immutability", () => {
    it("blocks updates and deletes of ledger entries", async () => {
        const { account } = await createFundedUser(100)
        const entry = await ledgerModel.findOne({ account: account._id })

        await expect(ledgerModel.updateOne({ _id: entry._id }, { amount: 1 })).rejects.toThrow(/immutable/)
        await expect(ledgerModel.deleteOne({ _id: entry._id })).rejects.toThrow(/immutable/)
        await expect(ledgerModel.deleteMany({})).rejects.toThrow(/immutable/)
        await expect(ledgerModel.findOneAndUpdate({ _id: entry._id }, { amount: 1 })).rejects.toThrow(/immutable/)

        expect((await ledgerModel.findById(entry._id)).amount).toBe(100)
    })

    it("ignores changes to immutable fields on a loaded entry", async () => {
        const { account } = await createFundedUser(100)
        const entry = await ledgerModel.findOne({ account: account._id })

        entry.amount = 1
        entry.type = "DEBIT"
        await entry.save()

        const reloaded = await ledgerModel.findById(entry._id)
        expect(reloaded.amount).toBe(100)
        expect(reloaded.type).toBe("CREDIT")
    })
})
