/**
 * token generator helpers — lib/auth/tokens.js
 *
 * creates cryptographically secure tokens for email verification
 * and password reset flows using node crypto.
 */

import "server-only"
import crypto from "crypto"

/**
 * generates a secure random hex token string.
 *
 * @returns {string} 64 character hex string
 */
export function generateToken() {
    return crypto.randomBytes(32).toString("hex")
}

/**
 * hashes a token with sha256 before storing it in db.
 * prevents token compromise if the database leaks.
 *
 * @param {string} token — raw token string
 * @returns {string} sha256 hash hex string
 */
export function hashToken(token) {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex")
}
