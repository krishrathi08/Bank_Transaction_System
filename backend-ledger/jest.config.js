/** @type {import('jest').Config} */
module.exports = {
    testEnvironment: "node",
    testMatch: [ "<rootDir>/tests/**/*.test.js" ],
    globalSetup: "<rootDir>/tests/globalSetup.js",
    globalTeardown: "<rootDir>/tests/globalTeardown.js",
    setupFiles: [ "<rootDir>/tests/setupEnv.js" ],
    testTimeout: 60000,
    collectCoverageFrom: [ "src/**/*.js" ]
}
