const request = require("supertest")
const app = require("../src/app")
const userModel = require("../src/models/user.model")
const blackListModel = require("../src/models/blackList.model")
const { connectTestDb, clearTestDb, disconnectTestDb } = require("./helpers/db")
const { createUser } = require("./helpers/factories")
const rateLimiter = require("../src/middleware/rateLimit.middleware")

beforeAll(connectTestDb)
beforeEach(async () => {
    rateLimiter.reset()
    await clearTestDb()
})
afterAll(disconnectTestDb)

const register = (body) => request(app).post("/api/auth/register").send(body)
const validUser = { name: "Asha Rao", email: "asha@example.com", password: "Passw0rd!" }

describe("POST /api/auth/register", () => {
    it("creates a customer and returns a token plus a hardened cookie", async () => {
        const res = await register(validUser)

        expect(res.status).toBe(201)
        expect(res.body.user).toMatchObject({ email: "asha@example.com", name: "Asha Rao", role: "CUSTOMER" })
        expect(res.body.token).toEqual(expect.any(String))
        expect(res.body.user).not.toHaveProperty("password")

        const cookie = res.headers["set-cookie"].find((value) => value.startsWith("token="))
        expect(cookie).toMatch(/HttpOnly/i)
        expect(cookie).toMatch(/SameSite=Lax/i)
        expect(cookie).toMatch(/Max-Age=259200/)
    })

    it("hashes the password", async () => {
        await register(validUser)

        const stored = await userModel.findOne({ email: "asha@example.com" }).select("+password")
        expect(stored.password).not.toBe(validUser.password)
        expect(stored.password).toMatch(/^\$2[aby]\$/)
    })

    it("gives the configured admin email the ADMIN role", async () => {
        const res = await register({ ...validUser, email: process.env.ADMIN_EMAIL })

        expect(res.status).toBe(201)
        expect(res.body.user.role).toBe("ADMIN")
    })

    it("rejects a duplicate email", async () => {
        await register(validUser)
        const res = await register(validUser)

        expect(res.status).toBe(422)
    })

    it.each([
        [ "invalid email", { ...validUser, email: "not-an-email" } ],
        [ "short password", { ...validUser, password: "123" } ],
        [ "missing name", { email: "x@example.com", password: "Passw0rd!" } ]
    ])("rejects %s with a 400", async (_label, body) => {
        const res = await register(body)

        expect(res.status).toBe(400)
        expect(await userModel.countDocuments()).toBe(0)
    })
})

describe("POST /api/auth/login", () => {
    it("logs in with the right password", async () => {
        await register(validUser)

        const res = await request(app).post("/api/auth/login").send({ email: validUser.email, password: validUser.password })

        expect(res.status).toBe(200)
        expect(res.body.token).toEqual(expect.any(String))
    })

    it("treats email case-insensitively", async () => {
        await register(validUser)

        const res = await request(app).post("/api/auth/login").send({ email: "ASHA@Example.com", password: validUser.password })

        expect(res.status).toBe(200)
    })

    it("gives the same error for a wrong password and an unknown email", async () => {
        await register(validUser)

        const wrongPassword = await request(app).post("/api/auth/login").send({ email: validUser.email, password: "nope-nope" })
        const unknownEmail = await request(app).post("/api/auth/login").send({ email: "ghost@example.com", password: "whatever" })

        expect(wrongPassword.status).toBe(401)
        expect(unknownEmail.status).toBe(401)
        expect(wrongPassword.body.message).toBe(unknownEmail.body.message)
    })

    it("does not let a Google-only account sign in with a password", async () => {
        const user = await createUser({ authProvider: "google" })

        const res = await request(app).post("/api/auth/login").send({ email: user.email, password: "Passw0rd!" })

        expect([ 400, 401 ]).toContain(res.status)
    })
})

describe("protected routes and logout", () => {
    it("rejects requests without a token", async () => {
        const res = await request(app).get("/api/accounts")
        expect(res.status).toBe(401)
    })

    it("rejects a malformed or foreign token", async () => {
        const res = await request(app).get("/api/accounts").set("Authorization", "Bearer not.a.jwt")
        expect(res.status).toBe(401)
    })

    it("accepts the token from the Authorization header or from the cookie", async () => {
        const { body } = await register(validUser)

        const viaHeader = await request(app).get("/api/accounts").set("Authorization", `Bearer ${body.token}`)
        const viaCookie = await request(app).get("/api/accounts").set("Cookie", `token=${body.token}`)

        expect(viaHeader.status).toBe(200)
        expect(viaCookie.status).toBe(200)
    })

    it("blacklists the token on logout", async () => {
        const { body } = await register(validUser)

        const logout = await request(app).post("/api/auth/logout").set("Authorization", `Bearer ${body.token}`)
        expect(logout.status).toBe(200)
        expect(await blackListModel.countDocuments({ token: body.token })).toBe(1)

        const after = await request(app).get("/api/accounts").set("Authorization", `Bearer ${body.token}`)
        expect(after.status).toBe(401)
    })

    it("rejects a token whose user no longer exists", async () => {
        const { body } = await register(validUser)
        await userModel.deleteMany({})

        const res = await request(app).get("/api/accounts").set("Authorization", `Bearer ${body.token}`)

        expect(res.status).toBe(401)
    })
})

describe("password reset", () => {
    const forgot = (email) => request(app).post("/api/auth/forgot-password").send({ email })
    const reset = (body) => request(app).post("/api/auth/reset-password").send(body)

    it("answers the same way for known and unknown emails", async () => {
        await register(validUser)

        const known = await forgot(validUser.email)
        const unknown = await forgot("ghost@example.com")

        expect(known.status).toBe(200)
        expect(unknown.status).toBe(200)
        expect(known.body.message).toBe(unknown.body.message)
    })

    it("lets the user choose a new password with the emailed token, once", async () => {
        await register(validUser)
        await forgot(validUser.email)
        const { resetPasswordToken } = await userModel.findOne({ email: validUser.email }).select("+resetPasswordToken")

        const done = await reset({ token: resetPasswordToken, password: "BrandNew#1" })
        expect(done.status).toBe(200)

        const oldLogin = await request(app).post("/api/auth/login").send({ email: validUser.email, password: validUser.password })
        const newLogin = await request(app).post("/api/auth/login").send({ email: validUser.email, password: "BrandNew#1" })
        expect(oldLogin.status).toBe(401)
        expect(newLogin.status).toBe(200)

        const replay = await reset({ token: resetPasswordToken, password: "Another#2" })
        expect(replay.status).toBe(400)
    })

    it("rejects expired tokens and short passwords", async () => {
        await register(validUser)
        await forgot(validUser.email)
        const user = await userModel.findOne({ email: validUser.email }).select("+resetPasswordToken")
        await userModel.updateOne({ _id: user._id }, { resetPasswordExpires: new Date(Date.now() - 1000) })

        expect((await reset({ token: user.resetPasswordToken, password: "BrandNew#1" })).status).toBe(400)
        expect((await reset({ token: "whatever", password: "123" })).status).toBe(400)
        expect((await reset({})).status).toBe(400)
    })
})
