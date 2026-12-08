const crypto = require("crypto")
const userModel = require("../../src/models/user.model")
const accountModel = require("../../src/models/account.model")
const { executeTransaction } = require("../../src/services/transaction.service")

const uniqueKey = () => crypto.randomUUID()

async function createUser(overrides = {}) {
    const id = crypto.randomBytes(4).toString("hex")

    return userModel.create({
        name: `Test User ${id}`,
        email: `user-${id}@example.com`,
        password: "Passw0rd!",
        ...overrides
    })
}

async function createAccount(user, overrides = {}) {
    return accountModel.create({ user: user._id, ...overrides })
}

/** Credits an account through the real service so the ledger stays consistent. */
async function fundAccount(user, account, amount) {
    return executeTransaction({
        initiatedBy: user._id,
        toAccountId: account._id,
        amount,
        idempotencyKey: uniqueKey(),
        type: "DEPOSIT",
        source: "SYSTEM"
    })
}

/** A user with one account holding the given balance. */
async function createFundedUser(balance = 1000, overrides = {}) {
    const user = await createUser(overrides)
    const account = await createAccount(user)
    if (balance > 0) {
        await fundAccount(user, account, balance)
    }
    return { user, account }
}

module.exports = {
    uniqueKey,
    createUser,
    createAccount,
    fundAccount,
    createFundedUser
}
