/**
 * network proxy handler — proxy.js
 *
 * next.js 16 entry for request interception (replaces middleware.js).
 * handles optimistic redirects for protected routes and verifies role clearance.
 */

import { NextResponse } from "next/server"
import { jwtVerify } from "jose"

/* private routes that require an active session */
const PROTECTED_ROUTES = [
    "/dashboard",
    "/write",
    "/settings",
    "/admin",
]

/* staff-only route prefix */
const STAFF_ROUTE_PREFIX = "/admin"

/* writer-only route prefix */
const WRITER_ROUTE_PREFIX = "/write"

/* guest-only routes that redirect logged-in users away */
const AUTH_ROUTES = [
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
]

const SESSION_COOKIE_NAME = "storyblogs-session"

/* secret key for verifying session tokens in proxy */
const secretKey = process.env.AUTH_SECRET
const encodedKey = new TextEncoder().encode(secretKey)

/**
 * decodes and verifies session token inside proxy.
 *
 * @param {string|undefined} token — raw jwt cookie value
 * @returns {Promise<Object|null>} session payload or null
 */
async function verifySessionToken(token) {
    if (!token) {
        return null
    }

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
 * request proxy runner for optimistic auth and role checks.
 *
 * @param {import("next/server").NextRequest} request — incoming request object
 * @returns {Promise<NextResponse>} redirect response or pass-through
 */
export async function proxy(request) {
    const { pathname } = request.nextUrl
    const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)
    const sessionPayload = await verifySessionToken(sessionCookie?.value)
    const isAuthenticated = !!sessionPayload

    /* send unauthenticated users to login if hitting a protected path */
    const isProtectedRoute = PROTECTED_ROUTES.some((route) =>
        pathname.startsWith(route)
    )

    if (isProtectedRoute && !isAuthenticated) {
        const loginUrl = new URL("/login", request.url)
        loginUrl.searchParams.set("redirect", pathname)
        return NextResponse.redirect(loginUrl)
    }

    /* send logged-in users to home if hitting guest-only auth pages */
    const isAuthRoute = AUTH_ROUTES.some((route) =>
        pathname.startsWith(route)
    )

    if (isAuthRoute && isAuthenticated) {
        return NextResponse.redirect(new URL("/", request.url))
    }

    /* guard staff and admin sections against standard readers and writers */
    if (pathname.startsWith(STAFF_ROUTE_PREFIX) && isAuthenticated) {
        const staffRoles = ["admin", "moderator", "editor"]
        if (!staffRoles.includes(sessionPayload.role)) {
            return NextResponse.redirect(new URL("/unauthorized", request.url))
        }
    }

    /* guard write routes against non-author accounts */
    if (pathname.startsWith(WRITER_ROUTE_PREFIX) && isAuthenticated) {
        const authorRoles = ["writer", "admin"]
        if (!authorRoles.includes(sessionPayload.role)) {
            return NextResponse.redirect(new URL("/unauthorized", request.url))
        }
    }

    return NextResponse.next()
}

/**
 * matcher definition to exclude static assets from proxy execution
 */
export const config = {
    matcher: [
        /* skip next internals, icons, images and public api endpoints */
        "/((?!_next/static|_next/image|favicon.ico|images|api).*)",
    ],
}
