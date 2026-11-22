/**
 * env variable validator — lib/utils/env.js
 *
 * safe getter for required environment variables with early error reporting.
 */

/**
 * reads an environment variable or throws an explicit error if missing.
 *
 * @param {string} name — environment variable key
 * @param {string} [fallback] — optional fallback value
 * @returns {string} environment variable value
 */
export function getEnvVariable(name, fallback) {
    const value = process.env[name] || fallback

    if (!value) {
        throw new Error(
            `environment variable "${name}" is missing in .env.local`
        )
    }

    return value
}
