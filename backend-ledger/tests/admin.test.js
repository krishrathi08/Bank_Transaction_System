const request = require("supertest")
const app = require("../src/app")
const accountModel = require("../src/models/account.model")
const { executeTransaction } = require("../src/services/transaction.service")
const { connectTestDb, clearTestDb, disconnectTestDb } = require("./helpers/db")
const { uniqueKey, createUser, createAccount, createFundedUser } = require("./helpers/factories")
const { authHeader } = require("./helpers/auth")

beforeAll(connectTestDb)
beforeEach(clearTestDb)
afterAll(disconnectTestDb)

const adminRoutes = [
    [ "get", "/api/admin/overview" ],
    [ "get", "/api/admin/transactions" ],
    [ "patch", "/api/admin/accounts/507f1f77bcf86cd799439011/status" ]
]

describe("admin route guards", () => {
    it.each(adminRoutes)("%s %s requires a token", async (method, path) => {
        const res = await request(app)[ method ](path).send({ status: "FROZEN" })
        expect(res.status).toBe(401)
    })

    it.each(adminRoutes)("%s %s is forbidden for customers", async (method, path) => {
        const customer = await createUser()

        const res = await request(app)[ method ](path).set(authHeader(customer)).send({ status: "FROZEN" })

        expect(res.status).toBe(403)
    })
})

describe("admin console", () => {
    it("reports platform metrics and recent users", async () => {
        const admin = await createUser({ role: "ADMIN" })
        const { user, account } = await createFundedUser(100)
        const other = await createAccount(await createUser())
        await executeTransaction({ initiatedBy: user._id, fromAccountId: account._id, toAccountId: other._id, amount: 10, idempotencyKey: uniqueKey() })

        const res = await request(app).get("/api/admin/overview").set(authHeader(admin))

        expect(res.status).toBe(200)
        expect(res.body.metrics).toEqual({
            totalUsers: 3,
            totalAccounts: 2,
            totalTransactions: 2,
            flaggedTransactions: 1
        })
        expect(res.body.recentUsers).toHaveLength(3)
    })

    it("lists transactions across all users", async () => {
        const admin = await createUser({ role: "ADMIN" })
        await createFundedUser(50)
        await createFundedUser(70)

        const res = await request(app).get("/api/admin/transactions").set(authHeader(admin))

        expect(res.status).toBe(200)
        expect(res.body.transactions).toHaveLength(2)
    })

    it("freezes an account, which then blocks transfers from it", async () => {
        const admin = await createUser({ role: "ADMIN" })
        const { user, account } = await createFundedUser(100)
        const other = await createAccount(await createUser())

        const res = await request(app)
            .patch(`/api/admin/accounts/${account._id}/status`)
            .set(authHeader(admin))
            .send({ status: "FROZEN" })

        expect(res.status).toBe(200)
        expect(res.body.account.status).toBe("FROZEN")
        await expect(
            executeTransaction({ initiatedBy: user._id, fromAccountId: account._id, toAccountId: other._id, amount: 10, idempotencyKey: uniqueKey() })
        ).rejects.toThrow(/Source account must be active/)
    })

    it("rejects an unknown status value and leaves the account unchanged", async () => {
        const admin = await createUser({ role: "ADMIN" })
        const { account } = await createFundedUser(0)

        const res = await request(app)
            .patch(`/api/admin/accounts/${account._id}/status`)
            .set(authHeader(admin))
            .send({ status: "BANANA" })

        expect(res.status).toBe(400)
        expect((await accountModel.findById(account._id)).status).toBe("ACTIVE")
    })

    it("answers 404 for an account that does not exist", async () => {
        const admin = await createUser({ role: "ADMIN" })

        const res = await request(app)
            .patch("/api/admin/accounts/507f1f77bcf86cd799439011/status")
            .set(authHeader(admin))
            .send({ status: "FROZEN" })

        expect(res.status).toBe(404)
    })
})
