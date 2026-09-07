const { MongoMemoryReplSet } = require("mongodb-memory-server")

// The ledger relies on multi-document transactions, which MongoDB only supports on a replica
// set. Start a single-node replica set once for the whole run, unless the caller already
// provides one through MONGO_TEST_URI.
module.exports = async () => {
    if (process.env.MONGO_TEST_URI) {
        return
    }

    const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
    process.env.MONGO_TEST_URI = replSet.getUri()
    globalThis.__REPLSET__ = replSet
}
