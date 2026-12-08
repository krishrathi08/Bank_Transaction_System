const request = require("supertest")
const app = require("../src/app")
const scheduledPaymentModel = require("../src/models/scheduledPayment.model")
const transactionModel = require("../src/models/transaction.model")
const { computeNextRunAt } = require("../src/services/transaction.service")
const { connectTestDb, clearTestDb, disconnectTestDb } = require("./helpers/db")
const { createUser, createAccount, createFundedUser } = require("./helpers/factories")
const { authHeader } = require("./helpers/auth")

beforeAll(connectTestDb)
beforeEach(clearTestDb)
afterAll(disconnectTestDb)

describe("computeNextRunAt", () => {
    it("adds 7 days for WEEKLY", () => {
        const next = computeNextRunAt(new Date("2026-01-01T10:00:00Z"), "WEEKLY")
        expect(next.toISOString()).toBe("2026-01-08T10:00:00.000Z")
    })

    it("adds one calendar month for MONTHLY", () => {
        const next = computeNextRunAt(new Date("2026-03-15T10:00:00Z"), "MONTHLY")
        expect(next.toISOString()).toBe("2026-04-15T10:00:00.000Z")
    })

    it("rolls over the year boundary", () => {
        const next = computeNextRunAt(new Date("2026-12-20T10:00:00Z"), "MONTHLY")
        expect(next.toISOString()).toBe("2027-01-20T10:00:00.000Z")
    })

    it("returns null for one-off schedules", () => {
        expect(computeNextRunAt(new Date(), "ONCE")).toBeNull()
    })

    it("does not mutate its input", () => {
        const input = new Date("2026-01-01T10:00:00Z")
        computeNextRunAt(input, "WEEKLY")
        expect(input.toISOString()).toBe("2026-01-01T10:00:00.000Z")
    })
})

describe("POST /api/schedules", () => {
    it("creates a schedule from the caller's own account", async () => {
        const { user, account: from } = await createFundedUser(100)
        const to = await createAccount(await createUser())

        const res = await request(app)
            .post("/api/schedules")
            .set(authHeader(user))
            .send({ fromAccount: from._id, toAccount: to._id, amount: "25.50", frequency: "WEEKLY", nextRunAt: new Date() })

        expect(res.status).toBe(201)
        expect(res.body.schedule.amount).toBe(25.5)
        expect(res.body.schedule.frequency).toBe("WEEKLY")
    })

    it("refuses to schedule a debit from someone else's account", async () => {
        const victim = await createFundedUser(1000)
        const attacker = await createFundedUser(0)

        const res = await request(app)
            .post("/api/schedules")
            .set(authHeader(attacker.user))
            .send({ fromAccount: victim.account._id, toAccount: attacker.account._id, amount: 500, nextRunAt: new Date() })

        expect(res.status).toBe(403)
        expect(await scheduledPaymentModel.countDocuments()).toBe(0)
    })

    it.each([ 0, -5, "abc", 10.999 ])("rejects an invalid amount (%s)", async (amount) => {
        const { user, account: from } = await createFundedUser(100)
        const to = await createAccount(await createUser())

        const res = await request(app)
            .post("/api/schedules")
            .set(authHeader(user))
            .send({ fromAccount: from._id, toAccount: to._id, amount, nextRunAt: new Date() })

        expect(res.status).toBe(400)
    })

    it("requires authentication", async () => {
        const res = await request(app).post("/api/schedules").send({})
        expect(res.status).toBe(401)
    })
})

describe("POST /api/schedules/process-due", () => {
    const dueSchedule = (user, from, to, overrides = {}) =>
        scheduledPaymentModel.create({
            user: user._id,
            fromAccount: from._id,
            toAccount: to._id,
            amount: 10,
            frequency: "WEEKLY",
            nextRunAt: new Date(Date.now() - 60 * 1000),
            ...overrides
        })

    it("runs due schedules, advances recurring ones and completes one-offs", async () => {
        const { user, account: from } = await createFundedUser(100)
        const to = await createAccount(await createUser())
        const weekly = await dueSchedule(user, from, to)
        const once = await dueSchedule(user, from, to, { frequency: "ONCE", amount: 5 })
        const originalDue = weekly.nextRunAt

        const res = await request(app).post("/api/schedules/process-due").set(authHeader(user))

        expect(res.status).toBe(200)
        expect(res.body.processedCount).toBe(2)
        expect(res.body.failed).toEqual([])
        expect(await from.getBalance()).toBe(85)

        const weeklyAfter = await scheduledPaymentModel.findById(weekly._id)
        expect(weeklyAfter.status).toBe("ACTIVE")
        expect(weeklyAfter.nextRunAt.getTime()).toBe(originalDue.getTime() + 7 * 24 * 60 * 60 * 1000)
        expect((await scheduledPaymentModel.findById(once._id)).status).toBe("COMPLETED")
    })

    it("skips paused and future schedules", async () => {
        const { user, account: from } = await createFundedUser(100)
        const to = await createAccount(await createUser())
        await dueSchedule(user, from, to, { status: "PAUSED" })
        await dueSchedule(user, from, to, { nextRunAt: new Date(Date.now() + 86400000) })

        const res = await request(app).post("/api/schedules/process-due").set(authHeader(user))

        expect(res.body.processedCount).toBe(0)
        expect(await from.getBalance()).toBe(100)
    })

    it("does not pay twice when the same due run is processed again", async () => {
        const { user, account: from } = await createFundedUser(100)
        const to = await createAccount(await createUser())
        const schedule = await dueSchedule(user, from, to)

        await request(app).post("/api/schedules/process-due").set(authHeader(user))
        // simulate a crash after the transfer but before the schedule was saved
        await scheduledPaymentModel.updateOne({ _id: schedule._id }, { nextRunAt: schedule.nextRunAt })
        const retry = await request(app).post("/api/schedules/process-due").set(authHeader(user))

        expect(retry.status).toBe(200)
        expect(await from.getBalance()).toBe(90)
        expect(await transactionModel.countDocuments({ type: "TRANSFER", status: "COMPLETED" })).toBe(1)
    })

    it("reports a failing schedule and still runs the others", async () => {
        const { user, account: from } = await createFundedUser(20)
        const to = await createAccount(await createUser())
        const tooBig = await dueSchedule(user, from, to, { amount: 500 })
        await dueSchedule(user, from, to, { amount: 8 })

        const res = await request(app).post("/api/schedules/process-due").set(authHeader(user))

        expect(res.status).toBe(200)
        expect(res.body.processedCount).toBe(1)
        expect(res.body.failed).toHaveLength(1)
        expect(String(res.body.failed[0].scheduleId)).toBe(String(tooBig._id))
        expect(res.body.failed[0].message).toMatch(/Insufficient balance/)
        expect(await from.getBalance()).toBe(12)
    })

    it("only processes the caller's own schedules", async () => {
        const mine = await createFundedUser(100)
        const theirs = await createFundedUser(100)
        const sink = await createAccount(await createUser())
        await dueSchedule(theirs.user, theirs.account, sink)

        const res = await request(app).post("/api/schedules/process-due").set(authHeader(mine.user))

        expect(res.body.processedCount).toBe(0)
        expect(await theirs.account.getBalance()).toBe(100)
    })
})

describe("PATCH /api/schedules/:id/status", () => {
    it("pauses a schedule and rejects unknown statuses", async () => {
        const { user, account: from } = await createFundedUser(100)
        const to = await createAccount(await createUser())
        const schedule = await scheduledPaymentModel.create({
            user: user._id, fromAccount: from._id, toAccount: to._id, amount: 10, nextRunAt: new Date()
        })

        const ok = await request(app).patch(`/api/schedules/${schedule._id}/status`).set(authHeader(user)).send({ status: "PAUSED" })
        expect(ok.status).toBe(200)
        expect(ok.body.schedule.status).toBe("PAUSED")

        const bad = await request(app).patch(`/api/schedules/${schedule._id}/status`).set(authHeader(user)).send({ status: "DELETED" })
        expect(bad.status).toBe(400)
    })

    it("cannot change another user's schedule", async () => {
        const owner = await createFundedUser(100)
        const other = await createFundedUser(100)
        const sink = await createAccount(await createUser())
        const schedule = await scheduledPaymentModel.create({
            user: owner.user._id, fromAccount: owner.account._id, toAccount: sink._id, amount: 10, nextRunAt: new Date()
        })

        const res = await request(app).patch(`/api/schedules/${schedule._id}/status`).set(authHeader(other.user)).send({ status: "PAUSED" })

        expect(res.status).toBe(404)
        expect((await scheduledPaymentModel.findById(schedule._id)).status).toBe("ACTIVE")
    })
})
