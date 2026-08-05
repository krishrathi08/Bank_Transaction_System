function notFoundMiddleware(req, res) {
    res.status(404).json({
        message: `Route not found: ${req.method} ${req.originalUrl}`
    })
}

// eslint-disable-next-line no-unused-vars
function errorMiddleware(err, req, res, next) {
    if (res.headersSent) {
        return next(err)
    }

    // Malformed JSON body
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ message: "Request body is not valid JSON" })
    }

    // Invalid ObjectId or other casting problems
    if (err.name === "CastError") {
        return res.status(400).json({ message: `Invalid value for ${err.path}` })
    }

    if (err.name === "ValidationError") {
        return res.status(400).json({ message: err.message })
    }

    // Unique index violation
    if (err.code === 11000) {
        return res.status(409).json({ message: "A record with these details already exists" })
    }

    console.error("Unhandled error:", err)

    const isProduction = process.env.NODE_ENV === "production"
    return res.status(err.status || 500).json({
        message: isProduction ? "Internal server error" : err.message || "Internal server error"
    })
}

module.exports = {
    notFoundMiddleware,
    errorMiddleware
}
