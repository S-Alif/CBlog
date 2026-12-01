/**
 * network proxy handler — proxy.js
 *
 * next.js 16 entry for request interception (replaces middleware.js).
 * handles optimistic redirects for protected routes and verifies multi-role clearance.
 */

import { NextResponse } from "next/server"
import { jwtVerify } from "jose"
import {
    AUTHOR_ROLES,
    STAFF_ROLES,
    hasAnyRole,
    normalizeRoles,
} from "@/lib/constants/roles"
import {
    AUTH_ROUTES,
    PROTECTED_ROUTES,
    ROUTES,
    STAFF_ROUTE_PREFIX,
    WRITER_ROUTE_PREFIX,
} from "@/lib/constants/routes"
import {
    SESSION_CONFIG,
    getAuthSecret,
} from "@/lib/constants/server-env"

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
        const encodedKey = new TextEncoder().encode(getAuthSecret())
        const { payload } = await jwtVerify(token, encodedKey, {
            algorithms: [SESSION_CONFIG.JWT_ALGORITHM],
        })
        return payload
    } catch {
        return null
    }
}

/**
 * request proxy runner for optimistic auth and multi-role checks.
 *
 * @param {import("next/server").NextRequest} request — incoming request object
 * @returns {Promise<NextResponse>} redirect response or pass-through
 */
export async function proxy(request) {
    const { pathname } = request.nextUrl
    const sessionCookie = request.cookies.get(SESSION_CONFIG.COOKIE_NAME)
    const sessionPayload = await verifySessionToken(sessionCookie?.value)
    const isAuthenticated = !!sessionPayload
    const userRoles = normalizeRoles(sessionPayload?.roles || sessionPayload?.role)

    /* send unauthenticated users to login if hitting a protected path */
    const isProtectedRoute = PROTECTED_ROUTES.some((route) =>
        pathname.startsWith(route)
    )

    if (isProtectedRoute && !isAuthenticated) {
        const loginUrl = new URL(ROUTES.LOGIN, request.url)
        loginUrl.searchParams.set("redirect", pathname)
        return NextResponse.redirect(loginUrl)
    }

    /* send logged-in users to home if hitting guest-only auth pages */
    const isAuthRoute = AUTH_ROUTES.some((route) =>
        pathname.startsWith(route)
    )

    if (isAuthRoute && isAuthenticated) {
        return NextResponse.redirect(new URL(ROUTES.HOME, request.url))
    }

    /* guard staff and admin sections against standard readers and writers */
    if (pathname.startsWith(STAFF_ROUTE_PREFIX) && isAuthenticated) {
        if (!hasAnyRole(userRoles, STAFF_ROLES)) {
            return NextResponse.redirect(new URL(ROUTES.UNAUTHORIZED, request.url))
        }
    }

    /* guard write routes against non-author accounts */
    if (pathname.startsWith(WRITER_ROUTE_PREFIX) && isAuthenticated) {
        if (!hasAnyRole(userRoles, AUTHOR_ROLES)) {
            return NextResponse.redirect(new URL(ROUTES.UNAUTHORIZED, request.url))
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
