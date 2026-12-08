const crypto = require("crypto")
const mongoose = require("mongoose")

// Register every model so indexes (unique idempotency keys, account numbers) are built
require("../../src/models/user.model")
require("../../src/models/account.model")
require("../../src/models/ledger.model")
require("../../src/models/transaction.model")
require("../../src/models/beneficiary.model")
require("../../src/models/scheduledPayment.model")
require("../../src/models/blackList.model")

/** Each test file gets its own database, so files can run in parallel without clashing. */
async function connectTestDb() {
    await mongoose.connect(process.env.MONGO_TEST_URI, {
        dbName: `test_${crypto.randomBytes(6).toString("hex")}`
    })

    for (const model of Object.values(mongoose.models)) {
        try {
            await model.createCollection()
        } catch (error) {
            // 48 = NamespaceExists
            if (error.code !== 48) throw error
        }
        await model.syncIndexes()
    }
}

async function clearTestDb() {
    // Use the raw collections: the ledger model deliberately blocks deleteMany
    for (const collection of Object.values(mongoose.connection.collections)) {
        await collection.deleteMany({})
    }
}

async function disconnectTestDb() {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
}

module.exports = {
    connectTestDb,
    clearTestDb,
    disconnectTestDb
}
