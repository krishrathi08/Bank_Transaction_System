const express = require("express")
const request = require("supertest")
const rateLimiter = require("../src/middleware/rateLimit.middleware")

function buildApp(options, { trustProxy } = {}) {
    const app = express()
    if (trustProxy !== undefined) {
        app.set("trust proxy", trustProxy)
    }
    app.get("/", rateLimiter(options), (req, res) => res.json({ ok: true }))
    return app
}

beforeEach(() => {
    rateLimiter.reset()
    jest.useRealTimers()
})

describe("rateLimiter", () => {
    it("allows requests up to the limit and then answers 429 with the configured message", async () => {
        const app = buildApp({ max: 3, windowMs: 60000, message: "Slow down" })

        for (let i = 0; i < 3; i += 1) {
            expect((await request(app).get("/")).status).toBe(200)
        }
        const blocked = await request(app).get("/")

        expect(blocked.status).toBe(429)
        expect(blocked.body).toEqual({ message: "Slow down" })
    })

    it("starts counting again once the window has passed", async () => {
        const app = buildApp({ max: 1, windowMs: 1000 })
        const realNow = Date.now
        let now = realNow()
        Date.now = () => now

        try {
            expect((await request(app).get("/")).status).toBe(200)
            expect((await request(app).get("/")).status).toBe(429)

            now += 1500

            expect((await request(app).get("/")).status).toBe(200)
        } finally {
            Date.now = realNow
        }
    })

    it("keeps separate buckets per client address", async () => {
        const app = buildApp({ max: 1 }, { trustProxy: 1 })

        expect((await request(app).get("/").set("X-Forwarded-For", "10.0.0.1")).status).toBe(200)
        expect((await request(app).get("/").set("X-Forwarded-For", "10.0.0.1")).status).toBe(429)
        expect((await request(app).get("/").set("X-Forwarded-For", "10.0.0.2")).status).toBe(200)
    })

    it("cannot be dodged by rotating a spoofed X-Forwarded-For header when no proxy is trusted", async () => {
        const app = buildApp({ max: 2 }, { trustProxy: false })

        const statuses = []
        for (const fake of [ "1.1.1.1", "2.2.2.2", "3.3.3.3", "4.4.4.4" ]) {
            statuses.push((await request(app).get("/").set("X-Forwarded-For", fake)).status)
        }

        expect(statuses).toEqual([ 200, 200, 429, 429 ])
    })

    it("uses the proxy-supplied address only when a proxy is trusted", async () => {
        const app = buildApp({ max: 1 }, { trustProxy: 1 })

        // Same real client appended by the trusted proxy: the spoofed left-most value is ignored
        const first = await request(app).get("/").set("X-Forwarded-For", "9.9.9.9, 10.0.0.5")
        const second = await request(app).get("/").set("X-Forwarded-For", "8.8.8.8, 10.0.0.5")

        expect(first.status).toBe(200)
        expect(second.status).toBe(429)
    })
})
