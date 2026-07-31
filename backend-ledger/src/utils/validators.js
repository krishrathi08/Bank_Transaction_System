const MAX_AMOUNT = 1_000_000_000

/**
 * Parses a money amount from request input.
 * Returns a finite number > 0 with at most 2 decimal places, or null when invalid.
 * Strings are accepted ("250.50") because form posts send them that way.
 */
function parseAmount(value) {
    // Only numbers and numeric strings: Number() would also coerce arrays like [5] or booleans
    if (typeof value !== "number" && typeof value !== "string") {
        return null
    }

    const amount = typeof value === "number" ? value : Number(value.trim() === "" ? NaN : value.trim())

    if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
        return null
    }

    if (Math.round(amount * 100) / 100 !== amount) {
        return null
    }

    return amount
}

const AMOUNT_ERROR_MESSAGE = "Amount must be a positive number with at most 2 decimal places"

module.exports = {
    parseAmount,
    AMOUNT_ERROR_MESSAGE,
    MAX_AMOUNT
}
