/**
 * session management helpers — lib/auth/session.js
 *
 * handles stateless jwt sessions via jose.
 * stores signed token in http-only cookies with 7-day lifetime.
 */

import "server-only"
import { SignJWT, jwtVerify } from "jose"
import { cookies } from "next/headers"

/* secret key for signing session tokens */
const secretKey = process.env.AUTH_SECRET
const encodedKey = new TextEncoder().encode(secretKey)

/* 7 day session expiration time in ms */
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000
const SESSION_COOKIE_NAME = "storyblogs-session"

/**
 * encrypts session payload into a signed jws token.
 *
 * @param {Object} payload — session data (userId, role)
 * @returns {Promise<string>} signed jwt string
 */
export async function encrypt(payload) {
    return new SignJWT(payload)
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(encodedKey)
}

/**
 * verifies and decodes a signed jwt session token.
 *
 * @param {string} token — token read from cookie
 * @returns {Promise<Object|null>} decoded payload or null if invalid/expired
 */
export async function decrypt(token) {
    try {
        const { payload } = await jwtVerify(token, encodedKey, {
            algorithms: ["HS256"],
        })
        return payload
    } catch {
        return null
    }
}

/**
 * creates an authenticated user session and writes http-only cookie.
 *
 * @param {string} userId — database identifier for the user
 * @param {string} role — account role for rbac checks
 * @returns {Promise<void>}
 */
export async function createSession(userId, role) {
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS)

    const sessionToken = await encrypt({
        userId,
        role,
        expiresAt: expiresAt.toISOString(),
    })

    const cookieStore = await cookies()

    cookieStore.set(SESSION_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        expires: expiresAt,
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
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)

    if (!sessionCookie?.value) {
        return null
    }

    const payload = await decrypt(sessionCookie.value)
    return payload
}

/**
 * refreshes session cookie expiration window on active requests.
 *
 * @returns {Promise<void|null>}
 */
export async function updateSession() {
    const cookieStore = await cookies()
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value
    const payload = await decrypt(sessionCookie)

    if (!sessionCookie || !payload) {
        return null
    }

    const newExpiresAt = new Date(Date.now() + SESSION_DURATION_MS)

    cookieStore.set(SESSION_COOKIE_NAME, sessionCookie, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        expires: newExpiresAt,
        sameSite: "lax",
        path: "/",
    })
}

/**
 * wipes the session cookie to log the user out.
 *
 * @returns {Promise<void>}
 */
export async function deleteSession() {
    const cookieStore = await cookies()
    cookieStore.delete(SESSION_COOKIE_NAME)
}
