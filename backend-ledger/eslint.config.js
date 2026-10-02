const js = require("@eslint/js")
const globals = require("globals")

module.exports = [
    { ignores: [ "node_modules/**", "coverage/**" ] },
    js.configs.recommended,
    {
        files: [ "**/*.js" ],
        languageOptions: {
            sourceType: "commonjs",
            globals: globals.node
        },
        rules: {
            "no-unused-vars": [ "error", { argsIgnorePattern: "^_", caughtErrors: "none" } ]
        }
    },
    {
        files: [ "tests/**/*.js" ],
        languageOptions: {
            globals: { ...globals.node, ...globals.jest }
        }
    }
]
