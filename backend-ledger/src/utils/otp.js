const crypto = require("crypto")

const OTP_TTL_MS = 5 * 60 * 1000
const OTP_MAX_ATTEMPTS = 5

/** 6-digit one-time code from a cryptographically secure source. */
function generateOtp() {
    return String(crypto.randomInt(100000, 1000000))
}

/**
 * Keyed hash so the plain code is never stored. A 6-digit space is small, so the key
 * (JWT_SECRET) matters: a leaked database alone cannot be used to recover codes.
 */
function hashOtp(code) {
    return crypto
        .createHmac("sha256", process.env.JWT_SECRET || "")
        .update(String(code))
        .digest("hex")
}

function otpMatches(code, expectedHash) {
    if (!code || !expectedHash) {
        return false
    }

    const actual = Buffer.from(hashOtp(code), "hex")
    const expected = Buffer.from(expectedHash, "hex")

    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
}

module.exports = {
    OTP_TTL_MS,
    OTP_MAX_ATTEMPTS,
    generateOtp,
    hashOtp,
    otpMatches
}
