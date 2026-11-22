/**
 * network proxy handler — proxy.js
 *
 * next.js 16 entry for request interception (replaces middleware.js).
 * handles optimistic redirects for protected and public auth routes.
 */

import { NextResponse } from "next/server"

/* private routes that require an active session */
const PROTECTED_ROUTES = [
    "/dashboard",
    "/write",
    "/settings",
    "/admin",
]

/* guest-only routes that redirect logged-in users away */
const AUTH_ROUTES = [
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
]

const SESSION_COOKIE_NAME = "storyblogs-session"

/**
 * request proxy runner for route protection checks.
 *
 * @param {import("next/server").NextRequest} request — incoming request object
 * @returns {NextResponse} redirect response or next handler pass-through
 */
export function proxy(request) {
    const { pathname } = request.nextUrl
    const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)
    const isAuthenticated = !!sessionCookie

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
