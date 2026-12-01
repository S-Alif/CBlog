/**
 * session management helpers — lib/auth/session.js
 *
 * handles stateless jwt sessions via jose using logical role keys
 * (never storing raw .env db role codes in browser cookies).
 * sessions are browser session cookies that drop on browser exit and
 * strictly expire after 8 hours.
 */

import "server-only"
import { SignJWT, jwtVerify } from "jose"
import { cookies } from "next/headers"
import { getPrimaryRole, normalizeRoles } from "@/lib/constants/roles"
import {
    SESSION_CONFIG,
    getAuthSecret,
    isProductionEnv,
} from "@/lib/constants/server-env"

/**
 * encodes the signing key lazily from server-env.
 *
 * @returns {Uint8Array} encoded hmac secret
 */
function getEncodedKey() {
    return new TextEncoder().encode(getAuthSecret())
}

/**
 * encrypts session payload into a signed jws token.
 * token hard-expires in 8 hours.
 *
 * @param {Object} payload — session data (userId, roles, role)
 * @returns {Promise<string>} signed jwt string
 */
export async function encrypt(payload) {
    return new SignJWT(payload)
        .setProtectedHeader({ alg: SESSION_CONFIG.JWT_ALGORITHM })
        .setIssuedAt()
        .setExpirationTime(SESSION_CONFIG.EXPIRATION_STRING)
        .sign(getEncodedKey())
}

/**
 * verifies and decodes a signed jwt session token.
 * jose rejects any token older than 8 hours.
 *
 * @param {string} token — token read from cookie
 * @returns {Promise<Object|null>} decoded payload or null if invalid/expired
 */
export async function decrypt(token) {
    try {
        const { payload } = await jwtVerify(token, getEncodedKey(), {
            algorithms: [SESSION_CONFIG.JWT_ALGORITHM],
        })

        const normalizedRoles = normalizeRoles(payload.roles || payload.role)
        return {
            ...payload,
            roles: normalizedRoles,
            role: getPrimaryRole(normalizedRoles),
        }
    } catch {
        return null
    }
}

/**
 * creates an authenticated user session and writes an http-only browser-session cookie.
 * accepts one logical role key or an array of logical role keys.
 *
 * @param {string} userId — database identifier for the user
 * @param {string|string[]} userRoles — logical role key(s) for rbac checks
 * @returns {Promise<void>}
 */
export async function createSession(userId, userRoles) {
    const expiresAt = new Date(Date.now() + SESSION_CONFIG.DURATION_MS)
    const roles = normalizeRoles(userRoles)
    const primaryRole = getPrimaryRole(roles)

    const sessionToken = await encrypt({
        userId,
        roles,
        role: primaryRole,
        expiresAt: expiresAt.toISOString(),
    })

    const cookieStore = await cookies()

    /* omit expires/maxAge so browser clears cookie on close */
    cookieStore.set(SESSION_CONFIG.COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure: isProductionEnv(),
        sameSite: "lax",
        path: "/",
    })
}

/**
 * reads and verifies the active session from incoming cookies.
 *
 * @returns {Promise<Object|null>} decoded session payload or null if unauthorized
 */
export async function getSession() {
    const cookieStore = await cookies()
    const sessionCookie = cookieStore.get(SESSION_CONFIG.COOKIE_NAME)

    if (!sessionCookie?.value) {
        return null
    }

    return decrypt(sessionCookie.value)
}

/**
 * wipes the session cookie to log the user out.
 *
 * @returns {Promise<void>}
 */
export async function deleteSession() {
    const cookieStore = await cookies()
    cookieStore.delete(SESSION_CONFIG.COOKIE_NAME)
}
