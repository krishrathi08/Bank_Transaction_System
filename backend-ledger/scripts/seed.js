/**
 * Seeds a database with demo users, accounts and a small transaction history.
 *
 *   npm run seed            (uses MONGO_URI from .env)
 *
 * Demo logins (password for all: Demo@1234):
 *   admin@ledgerbank.demo   ADMIN
 *   asha@ledgerbank.demo    CUSTOMER, 2 accounts, history, a saved beneficiary and a schedule
 *   ravi@ledgerbank.demo    CUSTOMER, 1 account
 *
 * The script refuses to run against a database that already has users unless --force is given,
 * and it never touches anything when NODE_ENV is "production".
 */
require("dotenv").config()

const mongoose = require("mongoose")
const userModel = require("../src/models/user.model")
const accountModel = require("../src/models/account.model")
const beneficiaryModel = require("../src/models/beneficiary.model")
const scheduledPaymentModel = require("../src/models/scheduledPayment.model")
const transactionModel = require("../src/models/transaction.model")
const ledgerModel = require("../src/models/ledger.model")
const { executeTransaction } = require("../src/services/transaction.service")

const DEMO_PASSWORD = "Demo@1234"

let keyCounter = 0
const key = () => `seed-${Date.now()}-${keyCounter++}`

async function seed() {
    const admin = await userModel.create({ name: "Ledger Admin", email: "admin@ledgerbank.demo", password: DEMO_PASSWORD, role: "ADMIN" })
    const asha = await userModel.create({ name: "Asha Rao", email: "asha@ledgerbank.demo", password: DEMO_PASSWORD })
    const ravi = await userModel.create({ name: "Ravi Menon", email: "ravi@ledgerbank.demo", password: DEMO_PASSWORD })

    const ashaPrimary = await accountModel.create({ user: asha._id, nickname: "Primary Account" })
    const ashaReserve = await accountModel.create({ user: asha._id, nickname: "Reserve Account 1" })
    const raviPrimary = await accountModel.create({ user: ravi._id, nickname: "Primary Account" })

    const deposit = (user, account, amount, note) =>
        executeTransaction({ initiatedBy: user._id, toAccountId: account._id, amount, note, idempotencyKey: key(), type: "DEPOSIT", source: "SYSTEM" })
    const transfer = (user, from, to, amount, note) =>
        executeTransaction({ initiatedBy: user._id, fromAccountId: from._id, toAccountId: to._id, amount, note, idempotencyKey: key() })

    await deposit(asha, ashaPrimary, 150000, "Salary credit")
    await deposit(ravi, raviPrimary, 40000, "Opening balance")
    await transfer(asha, ashaPrimary, ashaReserve, 25000, "Move to savings")
    await beneficiaryModel.create({ user: asha._id, account: raviPrimary._id, nickname: "Ravi (rent)", email: ravi.email })
    await transfer(asha, ashaPrimary, raviPrimary, 18000, "Monthly rent")
    await transfer(asha, ashaPrimary, raviPrimary, 1200, "Dinner split")
    await transfer(ravi, raviPrimary, ashaPrimary, 3500, "Refund")

    // A large transfer so the reports and admin views have something to show
    await deposit(ravi, raviPrimary, 200000, "Property sale advance")
    await transfer(ravi, raviPrimary, ashaReserve, 120000, "Family transfer")

    await scheduledPaymentModel.create({
        user: asha._id,
        fromAccount: ashaPrimary._id,
        toAccount: raviPrimary._id,
        amount: 18000,
        note: "Monthly rent",
        frequency: "MONTHLY",
        nextRunAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    })

    return { admin, asha, ravi, password: DEMO_PASSWORD }
}

async function main() {
    if (process.env.NODE_ENV === "production") {
        throw new Error("Refusing to seed demo data when NODE_ENV is production")
    }

    await mongoose.connect(process.env.MONGO_URI)

    if ((await userModel.countDocuments()) > 0) {
        if (!process.argv.includes("--force")) {
            throw new Error("The database already has users. Re-run with --force to add demo data anyway.")
        }
    }

    await seed()

    const [ users, accounts, transactions, entries ] = await Promise.all([
        userModel.countDocuments(),
        accountModel.countDocuments(),
        transactionModel.countDocuments(),
        ledgerModel.countDocuments()
    ])
    console.log(`Seeded. Database now has ${users} users, ${accounts} accounts, ${transactions} transactions, ${entries} ledger entries.`)
    console.log(`Log in with admin@ledgerbank.demo, asha@ledgerbank.demo or ravi@ledgerbank.demo (password ${DEMO_PASSWORD}).`)
}

if (require.main === module) {
    main()
        .catch((error) => {
            console.error(error.message)
            process.exitCode = 1
        })
        .finally(() => mongoose.disconnect())
}

module.exports = { seed, DEMO_PASSWORD }
