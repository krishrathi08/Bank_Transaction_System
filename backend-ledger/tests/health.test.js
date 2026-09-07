const request = require("supertest")
const mongoose = require("mongoose")
const app = require("../src/app")
const { connectTestDb, disconnectTestDb } = require("./helpers/db")

beforeAll(connectTestDb)
afterAll(disconnectTestDb)

describe("test harness", () => {
    it("connects to a replica set that supports transactions", async () => {
        const result = await mongoose.connection.transaction(async (session) => {
            const [ doc ] = await mongoose.models.user.create(
                [ { name: "Probe", email: "probe@example.com", password: "secret1" } ],
                { session }
            )
            return doc.email
        })

        expect(result).toBe("probe@example.com")
    })

    it("answers /api/health", async () => {
        const res = await request(app).get("/api/health")

        expect(res.status).toBe(200)
        expect(res.body).toHaveProperty("status")
    })

    it("returns a JSON 404 for unknown routes", async () => {
        const res = await request(app).get("/api/does-not-exist")

        expect(res.status).toBe(404)
        expect(res.body.message).toMatch(/not found/i)
    })
})
