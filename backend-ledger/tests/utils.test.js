const { parseAmount, MAX_AMOUNT } = require("../src/utils/validators")
const { generateOtp, hashOtp, otpMatches } = require("../src/utils/otp")

describe("parseAmount", () => {
    it.each([
        [ 1, 1 ],
        [ 250.5, 250.5 ],
        [ "250.50", 250.5 ],
        [ " 99 ", 99 ],
        [ 0.01, 0.01 ],
        [ MAX_AMOUNT, MAX_AMOUNT ]
    ])("accepts %p", (input, expected) => {
        expect(parseAmount(input)).toBe(expected)
    })

    it.each([
        0, -1, "-5", "abc", "", "  ", null, undefined, NaN, Infinity, true, false,
        10.999, "0.001", "1e3x", MAX_AMOUNT + 1, {}, [], [ 5 ]
    ])("rejects %p", (input) => {
        expect(parseAmount(input)).toBeNull()
    })
})

describe("otp helpers", () => {
    it("generates 6-digit codes that never start with zero", () => {
        for (let i = 0; i < 500; i += 1) {
            expect(generateOtp()).toMatch(/^[1-9]\d{5}$/)
        }
    })

    it("hashes deterministically and matches only the right code", () => {
        const hash = hashOtp("123456")

        expect(hash).toBe(hashOtp("123456"))
        expect(hash).not.toBe(hashOtp("123457"))
        expect(otpMatches("123456", hash)).toBe(true)
        expect(otpMatches("123457", hash)).toBe(false)
    })

    it("handles missing input without throwing", () => {
        expect(otpMatches(undefined, hashOtp("123456"))).toBe(false)
        expect(otpMatches("123456", undefined)).toBe(false)
        expect(otpMatches("123456", "not-hex")).toBe(false)
    })

    it("depends on JWT_SECRET, so a database leak alone cannot reveal codes", () => {
        const original = process.env.JWT_SECRET
        const before = hashOtp("123456")
        process.env.JWT_SECRET = "a-different-secret"
        const after = hashOtp("123456")
        process.env.JWT_SECRET = original

        expect(after).not.toBe(before)
    })
})
