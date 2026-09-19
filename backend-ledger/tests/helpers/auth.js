const jwt = require("jsonwebtoken")

/** Bearer header for a user, signed like the real login does. */
function authHeader(user) {
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: "1h" })
    return { Authorization: `Bearer ${token}` }
}

module.exports = { authHeader }
