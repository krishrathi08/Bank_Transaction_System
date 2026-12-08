const request = require("supertest")
const app = require("../src/app")
const emailService = require("../src/services/email.service")
const userModel = require("../src/models/user.model")
const transactionModel = require("../src/models/transaction.model")
const ledgerModel = require("../src/models/ledger.model")
const rateLimiter = require("../src/middleware/rateLimit.middleware")
const { OTP_MAX_ATTEMPTS } = require("../src/utils/otp")
const { connectTestDb, clearTestDb, disconnectTestDb } = require("./helpers/db")
const { uniqueKey, createUser, createAccount, createFundedUser } = require("./helpers/factories")
const { authHeader } = require("./helpers/auth")

let sentCodes

beforeAll(async () => {
    await connectTestDb()
})
beforeEach(async () => {
    rateLimiter.reset()
    await clearTestDb()
    sentCodes = []
    jest.spyOn(emailService, "sendOtpEmail").mockImplementation(async (_email, _name, code) => {
        sentCodes.push(code)
    })
    jest.spyOn(emailService, "sendTransactionEmail").mockResolvedValue()
})
afterEach(() => jest.restoreAllMocks())
afterAll(disconnectTestDb)

const lastCode = () => sentCodes[ sentCodes.length - 1 ]

async function initiate(user, from, to, amount = 100) {
    const res = await request(app)
        .post("/api/transactions")
        .set(authHeader(user))
        .send({ fromAccount: from._id, toAccount: to._id, amount, idempotencyKey: uniqueKey() })
    return res
}

const verify = (user, transactionId, otp) =>
    request(app).post("/api/transactions/verify-otp").set(authHeader(user)).send({ transactionId, otp })

async function setup(balance = 1000) {
    const sender = await createFundedUser(balance)
    const receiver = await createAccount(await createUser())
    return { ...sender, receiver }
}

describe("starting a transfer", () => {
    it("holds the transfer as PENDING_OTP and moves no money", async () => {
        const { user, account, receiver } = await setup()

        const res = await initiate(user, account, receiver, 250)

        expect(res.status).toBe(202)
        expect(res.body.status).toBe("PENDING_OTP")
        expect(res.body.transaction.status).toBe("PENDING_OTP")
        expect(lastCode()).toMatch(/^\d{6}$/)
        expect(await account.getBalance()).toBe(1000)
        expect(await receiver.getBalance()).toBe(0)
    })

    it("never stores the OTP in plain text", async () => {
        const { user, account, receiver } = await setup()

        await initiate(user, account, receiver)

        const stored = await userModel.findById(user._id).select("+otpHash")
        expect(stored.otpHash).toBeTruthy()
        expect(stored.otpHash).not.toContain(lastCode())
        expect(stored.otpHash).toMatch(/^[0-9a-f]{64}$/)
    })

    it("refuses to start a transfer from an account the caller does not own", async () => {
        const victim = await setup()
        const attacker = await createFundedUser(0)

        const res = await initiate(attacker.user, victim.account, attacker.account)

        expect(res.status).toBe(403)
        expect(sentCodes).toHaveLength(0)
    })

    it("rejects invalid amounts and overdrafts before sending a code", async () => {
        const { user, account, receiver } = await setup(100)

        expect((await initiate(user, account, receiver, -5)).status).toBe(400)
        expect((await initiate(user, account, receiver, "12abc")).status).toBe(400)
        expect((await initiate(user, account, receiver, 100.001)).status).toBe(400)
        expect((await initiate(user, account, receiver, 500)).status).toBe(400)
        expect(sentCodes).toHaveLength(0)
    })
})

describe("confirming with the OTP", () => {
    it("completes the transfer", async () => {
        const { user, account, receiver } = await setup()
        const started = await initiate(user, account, receiver, 300)

        const res = await verify(user, started.body.transaction._id, lastCode())

        expect(res.status).toBe(200)
        expect(res.body.transaction.status).toBe("COMPLETED")
        expect(await account.getBalance()).toBe(700)
        expect(await receiver.getBalance()).toBe(300)
    })

    it("cannot be replayed with the same code", async () => {
        const { user, account, receiver } = await setup()
        const started = await initiate(user, account, receiver, 300)
        const code = lastCode()

        await verify(user, started.body.transaction._id, code)
        const replay = await verify(user, started.body.transaction._id, code)

        expect(replay.status).toBe(400)
        expect(await account.getBalance()).toBe(700)
    })

    it("rejects a wrong code and leaves the transfer pending", async () => {
        const { user, account, receiver } = await setup()
        const started = await initiate(user, account, receiver)
        const wrong = lastCode() === "000000" ? "111111" : "000000"

        const res = await verify(user, started.body.transaction._id, wrong)

        expect(res.status).toBe(400)
        expect((await transactionModel.findById(started.body.transaction._id)).status).toBe("PENDING_OTP")
        expect(await account.getBalance()).toBe(1000)
    })

    it("locks the code after too many wrong guesses, even if the right one follows", async () => {
        const { user, account, receiver } = await setup()
        const started = await initiate(user, account, receiver)
        const code = lastCode()
        const wrong = code === "000000" ? "111111" : "000000"

        for (let attempt = 0; attempt < OTP_MAX_ATTEMPTS; attempt += 1) {
            expect((await verify(user, started.body.transaction._id, wrong)).status).toBe(400)
        }
        const afterLock = await verify(user, started.body.transaction._id, code)

        expect(afterLock.status).toBe(400)
        expect(await account.getBalance()).toBe(1000)
    })

    it("rejects an expired code", async () => {
        const { user, account, receiver } = await setup()
        const started = await initiate(user, account, receiver)
        await userModel.updateOne({ _id: user._id }, { otpExpires: new Date(Date.now() - 1000) })

        const res = await verify(user, started.body.transaction._id, lastCode())

        expect(res.status).toBe(400)
        expect(await account.getBalance()).toBe(1000)
    })

    it("requires both transactionId and otp", async () => {
        const { user } = await setup()

        expect((await verify(user, undefined, "123456")).status).toBe(400)
        expect((await verify(user, "507f1f77bcf86cd799439011", undefined)).status).toBe(400)
    })

    it("marks the transfer FAILED if the balance dropped below the amount in the meantime", async () => {
        const { user, account, receiver } = await setup(500)
        const started = await initiate(user, account, receiver, 400)
        const code = lastCode()
        await request(app)
            .post("/api/transactions/withdrawal")
            .set(authHeader(user))
            .send({ fromAccount: account._id, amount: 300, idempotencyKey: uniqueKey() })

        const res = await verify(user, started.body.transaction._id, code)

        expect(res.status).toBe(400)
        expect(res.body.message).toMatch(/Insufficient balance/)
        expect((await transactionModel.findById(started.body.transaction._id)).status).toBe("FAILED")
        expect(await account.getBalance()).toBe(200)
        expect(await receiver.getBalance()).toBe(0)
    })
})

describe("regression: confirming someone else's transfer", () => {
    it("another user with their own valid OTP cannot complete a victim's pending transfer", async () => {
        const victim = await setup(1000)
        const attacker = await setup(1000)
        const victimStart = await initiate(victim.user, victim.account, victim.receiver, 900)

        // The attacker starts a transfer of their own and gets a perfectly valid code
        await initiate(attacker.user, attacker.account, attacker.receiver, 1)
        const attackerCode = lastCode()

        const res = await verify(attacker.user, victimStart.body.transaction._id, attackerCode)

        expect(res.status).toBe(400)
        expect(await victim.account.getBalance()).toBe(1000)
        expect(await victim.receiver.getBalance()).toBe(0)
        expect((await transactionModel.findById(victimStart.body.transaction._id)).status).toBe("PENDING_OTP")
    })

    it("a code issued for one transfer cannot confirm another transfer of the same user", async () => {
        const { user, account, receiver } = await setup(1000)
        const first = await initiate(user, account, receiver, 100)
        const second = await initiate(user, account, receiver, 200)
        const secondCode = lastCode()

        // Only the most recent transfer is bound to the live code
        const wrongTarget = await verify(user, first.body.transaction._id, secondCode)
        expect(wrongTarget.status).toBe(400)
        expect(await account.getBalance()).toBe(1000)

        const rightTarget = await verify(user, second.body.transaction._id, secondCode)
        expect(rightTarget.status).toBe(200)
        expect(await account.getBalance()).toBe(800)
        expect(await ledgerModel.countDocuments({ transaction: first.body.transaction._id })).toBe(0)
    })
})
