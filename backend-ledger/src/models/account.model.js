const mongoose = require("mongoose")
const ledgerModel = require("./ledger.model")

const accountSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: [ true, "Account must be associated with a user" ],
        index: true
    },
    status: {
        type: String,
        enum: {
            values: [ "ACTIVE", "FROZEN", "CLOSED" ],
            message: "Status can be either ACTIVE, FROZEN or CLOSED",
        },
        default: "ACTIVE"
    },
    accountNumber: {
        type: String,
        required: true,
        unique: true
    },
    nickname: {
        type: String,
        trim: true,
        default: "Settlement Account"
    },
    currency: {
        type: String,
        required: [ true, "Currency is required for creating an account" ],
        default: "INR"
    },
    // Bumped inside every debit transaction. Two concurrent debits on the same account then
    // write the same document, so MongoDB aborts one with a write conflict and it re-checks
    // the balance after retrying. This is what prevents double spending.
    ledgerVersion: {
        type: Number,
        default: 0,
        select: false
    }
}, {
    timestamps: true
})

accountSchema.index({ user: 1, status: 1 })

// Mongoose 9 removed the next() callback from middleware; hooks are plain (async) functions now
accountSchema.pre("validate", function () {
    if (!this.accountNumber) {
        this.accountNumber = String(Date.now()).slice(-6) + String(Math.floor(1000 + Math.random() * 9000))
    }
})

accountSchema.methods.getBalance = async function (session = null) {
    const aggregation = ledgerModel.aggregate([
        { $match: { account: this._id } },
        {
            $group: {
                _id: null,
                totalDebit: {
                    $sum: {
                        $cond: [
                            { $eq: [ "$type", "DEBIT" ] },
                            "$amount",
                            0
                        ]
                    }
                },
                totalCredit: {
                    $sum: {
                        $cond: [
                            { $eq: [ "$type", "CREDIT" ] },
                            "$amount",
                            0
                        ]
                    }
                }
            }
        },
        {
            $project: {
                _id: 0,
                balance: { $subtract: [ "$totalCredit", "$totalDebit" ] }
            }
        }
    ])

    if (session) {
        aggregation.session(session)
    }

    const balanceData = await aggregation

    if (balanceData.length === 0) {
        return 0
    }

    return balanceData[ 0 ].balance

}


const accountModel = mongoose.model("account", accountSchema)



module.exports = accountModel
