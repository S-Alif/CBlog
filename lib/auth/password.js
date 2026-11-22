/**
 * password hashing utilities — lib/auth/password.js
 *
 * uses argon2id for secure password hashing and verification.
 * runs only on the server.
 */

import "server-only"
import argon2 from "argon2"

/**
 * hashes a raw password string using argon2id.
 *
 * @param {string} plainPassword — raw password provided by user
 * @returns {Promise<string>} hashed string safe for database storage
 */
export async function hashPassword(plainPassword) {
    return argon2.hash(plainPassword, {
        type: argon2.argon2id,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 4,
    })
}

/**
 * verifies a plain password against an argon2id hash.
 *
 * @param {string} hashedPassword — argon2id hash stored in db
 * @param {string} plainPassword — raw password candidate to verify
 * @returns {Promise<boolean>} true when password matches hash
 */
export async function verifyPassword(hashedPassword, plainPassword) {
    return argon2.verify(hashedPassword, plainPassword)
}
