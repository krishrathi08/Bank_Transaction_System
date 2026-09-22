process.env.NODE_ENV = "test"
process.env.JWT_SECRET = "test-jwt-secret"
process.env.ADMIN_EMAIL = "admin@example.com"
// No mail credentials: the email service logs that it is disabled instead of sending
delete process.env.EMAIL_USER
delete process.env.EMAIL_PASS

// Keep test output readable: the "email disabled" notice is expected without credentials
const originalWarn = console.warn
console.warn = (...args) => {
    if (typeof args[0] === "string" && /^(Email service is disabled|Skipping email)/.test(args[0])) return
    originalWarn(...args)
}
