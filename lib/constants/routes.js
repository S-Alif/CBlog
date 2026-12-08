/**
 * route path constants — lib/constants/routes.js
 *
 * centralized path definitions for navigation, redirects, and proxy guards.
 */

/**
 * primary application routes
 */
export const ROUTES = {
    HOME: "/",
    FOLLOWING: "/following",
    NOTIFICATIONS: "/notifications",
    STORIES: "/stories",
    BLOGS: "/blogs",
    LOGIN: "/login",
    SIGNUP: "/signup",
    FORGOT_PASSWORD: "/forgot-password",
    RESET_PASSWORD: "/reset-password",
    UNAUTHORIZED: "/unauthorized",
    SETTINGS: "/settings",
    SUBSCRIBE: "/subscribe",
    SUBSCRIBE_SUCCESS: "/subscribe/success",
    PURCHASE_SUCCESS: "/purchase/success",
    WRITER_DASHBOARD: "/write/dashboard",
    WRITE_BLOG: "/write",
    MY_BLOGS: "/write/my-blogs",
    WRITE_STORY: "/write/stories",
    MY_STORIES: "/write/my-stories",
    ADMIN_ROOT: "/admin",
    ADMIN_MODERATION: "/admin/moderation",
    ADMIN_COMMENTS: "/admin/comments",
    ADMIN_REPORTS: "/admin/reports",
    ADMIN_STORIES: "/admin/stories",
    ADMIN_SEO: "/admin/seo",
    ADMIN_SUPPORT: "/admin/support",
    ADMIN_FINANCE: "/admin/finance",
    ADMIN_USERS: "/admin/users",
}

/**
 * routes requiring an authenticated session
 */
export const PROTECTED_ROUTES = [
    "/dashboard",
    "/write",
    "/settings",
    "/notifications",
    "/admin",
]

/**
 * guest-only auth routes that redirect signed-in users away
 */
export const AUTH_ROUTES = [
    ROUTES.LOGIN,
    ROUTES.SIGNUP,
    ROUTES.FORGOT_PASSWORD,
    ROUTES.RESET_PASSWORD,
]

export const STAFF_ROUTE_PREFIX = "/admin"
export const WRITER_ROUTE_PREFIX = "/write"
