const scheduledPaymentModel = require("../models/scheduledPayment.model")
const accountModel = require("../models/account.model")
const { executeTransaction, computeNextRunAt } = require("../services/transaction.service")
const { parseAmount, AMOUNT_ERROR_MESSAGE } = require("../utils/validators")

async function createScheduledPaymentController(req, res) {
    const { fromAccount, toAccount, amount, note = "", frequency = "ONCE", nextRunAt } = req.body

    const parsedAmount = parseAmount(amount)
    if (parsedAmount === null) {
        return res.status(400).json({ message: AMOUNT_ERROR_MESSAGE })
    }

    const sourceAccount = await accountModel.findOne({ _id: fromAccount, user: req.user._id })
    if (!sourceAccount) {
        return res.status(403).json({
            message: "You can schedule payments only from your own accounts"
        })
    }

    const destinationAccount = await accountModel.findById(toAccount)
    if (!destinationAccount) {
        return res.status(404).json({
            message: "Destination account not found"
        })
    }

    const schedule = await scheduledPaymentModel.create({
        user: req.user._id,
        fromAccount,
        toAccount,
        amount: parsedAmount,
        note,
        frequency,
        nextRunAt
    })

    return res.status(201).json({
        schedule
    })
}

async function listScheduledPaymentsController(req, res) {
    const schedules = await scheduledPaymentModel.find({ user: req.user._id })
        .populate("fromAccount", "accountNumber nickname currency")
        .populate("toAccount", "accountNumber nickname currency")
        .sort({ nextRunAt: 1 })

    return res.status(200).json({
        schedules
    })
}

async function updateScheduledPaymentStatusController(req, res) {
    const { scheduleId } = req.params
    const { status } = req.body

    if (![ "ACTIVE", "PAUSED", "COMPLETED" ].includes(status)) {
        return res.status(400).json({
            message: "Status must be ACTIVE, PAUSED or COMPLETED"
        })
    }

    const schedule = await scheduledPaymentModel.findOneAndUpdate(
        { _id: scheduleId, user: req.user._id },
        { status },
        { new: true }
    )

    if (!schedule) {
        return res.status(404).json({
            message: "Scheduled payment not found"
        })
    }

    return res.status(200).json({
        schedule
    })
}

async function processDueScheduledPaymentsController(req, res) {
    const dueSchedules = await scheduledPaymentModel.find({
        user: req.user._id,
        status: "ACTIVE",
        nextRunAt: { $lte: new Date() }
    })

    const processed = []
    const failed = []

    for (const schedule of dueSchedules) {
        // Same schedule + same due date always yields the same key, so retrying this request
        // (or a crash between the transfer and schedule.save()) never pays twice.
        const idempotencyKey = `schedule-${schedule._id}-${schedule.nextRunAt.toISOString()}`

        try {
            const result = await executeTransaction({
                initiatedBy: req.user._id,
                fromAccountId: schedule.fromAccount,
                toAccountId: schedule.toAccount,
                amount: Number(schedule.amount),
                note: schedule.note,
                idempotencyKey,
                type: "TRANSFER",
                source: schedule.frequency === "ONCE" ? "SCHEDULED" : "RECURRING"
            })

            schedule.lastRunAt = new Date()

            const nextRunAt = computeNextRunAt(schedule.nextRunAt, schedule.frequency)
            schedule.nextRunAt = nextRunAt || schedule.nextRunAt

            if (!nextRunAt) {
                schedule.status = "COMPLETED"
            }

            await schedule.save()
            processed.push(result.transaction)
        } catch (error) {
            // One failing schedule (e.g. insufficient funds) must not block the others
            failed.push({
                scheduleId: schedule._id,
                message: error.message || "Scheduled payment failed"
            })
        }
    }

    return res.status(200).json({
        processedCount: processed.length,
        transactions: processed,
        failed
    })
}

module.exports = {
    createScheduledPaymentController,
    listScheduledPaymentsController,
    updateScheduledPaymentStatusController,
    processDueScheduledPaymentsController
}
