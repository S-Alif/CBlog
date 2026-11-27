/**
 * content encryption utility — lib/crypto/encryption.js
 *
 * handles aes-256-gcm authenticated encryption for story chapters.
 * ensures author manuscripts are encrypted at rest in mongodb
 * and only decrypted in memory during server-side rendering for authorized readers.
 */

import "server-only"
import crypto from "crypto"

/* derive a fixed 32-byte (256-bit) encryption key from auth secret */
const rawSecret = process.env.AUTH_SECRET || "default-secret-key-replace-in-env-32b"
const ENCRYPTION_KEY = crypto
    .createHash("sha256")
    .update(rawSecret)
    .digest()

const ALGORITHM = "aes-256-gcm"
const IV_LENGTH = 16

/**
 * encrypts plaintext html content using aes-256-gcm.
 *
 * @param {string} text — plain html content to encrypt
 * @returns {{ cipherText: string, iv: string, authTag: string }} encrypted payload
 */
export function encryptStoryContent(text) {
    const iv = crypto.randomBytes(IV_LENGTH)
    const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv)

    let encrypted = cipher.update(text, "utf8", "hex")
    encrypted += cipher.final("hex")

    const authTag = cipher.getAuthTag().toString("hex")

    return {
        cipherText: encrypted,
        iv: iv.toString("hex"),
        authTag,
    }
}

/**
 * decrypts aes-256-gcm cipher text back to plain html.
 *
 * @param {string} cipherText — encrypted hex string
 * @param {string} ivHex — initialization vector in hex
 * @param {string} authTagHex — gcm authentication tag in hex
 * @returns {string} decrypted plain html content
 */
export function decryptStoryContent(cipherText, ivHex, authTagHex) {
    try {
        const iv = Buffer.from(ivHex, "hex")
        const authTag = Buffer.from(authTagHex, "hex")
        const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv)

        decipher.setAuthTag(authTag)

        let decrypted = decipher.update(cipherText, "hex", "utf8")
        decrypted += decipher.final("utf8")

        return decrypted
    } catch (error) {
        console.error("failed to decrypt story chapter:", error)
        throw new Error("decryption failed or content was tampered with")
    }
}
