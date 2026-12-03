/**
 * content encryption utility — lib/crypto/encryption.js
 *
 * handles aes-256-gcm authenticated encryption for story chapters.
 * derives the 256-bit key lazily from AUTH_SECRET via server-env.
 */

import "server-only"
import crypto from "crypto"
import { getAuthSecret } from "@/lib/constants/server-env"

const ALGORITHM = "aes-256-gcm"
const IV_LENGTH = 16

/**
 * derives a 32-byte encryption key from the configured server auth secret.
 *
 * @returns {Buffer} 256-bit encryption key
 */
function getEncryptionKey() {
    return crypto
        .createHash("sha256")
        .update(getAuthSecret())
        .digest()
}

/**
 * encrypts plaintext html content using aes-256-gcm.
 *
 * @param {string} text — plain html content to encrypt
 * @returns {{ cipherText: string, iv: string, authTag: string }} encrypted payload
 */
export function encryptStoryContent(text) {
    const iv = crypto.randomBytes(IV_LENGTH)
    const cipher = crypto.createCipheriv(ALGORITHM, getEncryptionKey(), iv)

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
        const decipher = crypto.createDecipheriv(ALGORITHM, getEncryptionKey(), iv)

        decipher.setAuthTag(authTag)

        let decrypted = decipher.update(cipherText, "hex", "utf8")
        decrypted += decipher.final("utf8")

        return decrypted
    } catch (error) {
        console.error("failed to decrypt story chapter:", error)
        throw new Error("decryption failed or content was tampered with")
    }
}
