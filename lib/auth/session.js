/**
 * session management helpers — lib/auth/session.js
 *
 * handles stateless jwt sessions via jose.
 * sessions are browser session cookies (deleted when the browser closes)
 * and strictly expire after a maximum of 8 hours from login.
 */

import "server-only"
import { SignJWT, jwtVerify } from "jose"
import { cookies } from "next/headers"

/* secret key for signing session tokens */
const secretKey = process.env.AUTH_SECRET
const encodedKey = new TextEncoder().encode(secretKey)

/* 8 hour maximum session duration in ms */
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000
const SESSION_COOKIE_NAME = "storyblogs-session"

/**
 * encrypts session payload into a signed jws token.
 * token hard-expires in 8 hours.
 *
 * @param {Object} payload — session data (userId, role)
 * @returns {Promise<string>} signed jwt string
 */
export async function encrypt(payload) {
    return new SignJWT(payload)
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("8h")
        .sign(encodedKey)
}

/**
 * verifies and decodes a signed jwt session token.
 * jose will reject any token older than 8 hours.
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
 * notice: no expires or maxAge is passed to the cookie options,
 * making it a true browser session cookie that drops on browser exit.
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

    /* omit expires/maxAge so browser clears cookie on close */
    cookieStore.set(SESSION_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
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
 * wipes the session cookie to log the user out.
 *
 * @returns {Promise<void>}
 */
export async function deleteSession() {
    const cookieStore = await cookies()
    cookieStore.delete(SESSION_COOKIE_NAME)
}
