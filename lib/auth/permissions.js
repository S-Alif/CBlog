/**
 * role and permission definitions — lib/auth/permissions.js
 *
 * centralized rbac definition and guards for storyblogs.
 * enforces role hierarchy and granular action permissions across
 * server components, server actions, and route handlers.
 */

import "server-only"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/session"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"

/**
 * available user roles ordered by capability
 */
export const ROLES = {
    READER: "reader",
    WRITER: "writer",
    EDITOR: "editor",
    MODERATOR: "moderator",
    ADMIN: "admin",
}

/**
 * granular permissions for every platform action
 */
export const PERMISSIONS = {
    /* reading and consuming */
    READ_BLOG: "read:blog",
    READ_STORY_PREVIEW: "read:story_preview",
    PURCHASE_STORY: "purchase:story",
    SUBSCRIBE_PLATFORM: "subscribe:platform",
    CREATE_COMMENT: "comment:create",
    CREATE_REPORT: "report:create",

    /* writer capabilities */
    WRITE_BLOG: "write:blog",
    WRITE_STORY: "write:story",
    SET_STORY_PRICING: "pricing:story",
    CREATE_COUPON: "coupon:create",
    MANAGE_OWN_SEO: "seo:own_content",
    VIEW_OWN_ANALYTICS: "analytics:own",

    /* staff editorial & quality */
    SUGGEST_BLOG_EDIT: "blog:suggest_edit",
    REVIEW_REPORTED_CONTENT: "report:review",

    /* staff moderation */
    MODERATE_BLOG_QUEUE: "blog:moderate",
    RESOLVE_REPORT: "report:resolve",
    WARN_USER: "user:warn",
    BAN_USER: "user:ban",

    /* administrator exclusive */
    MANAGE_PLATFORM_SETTINGS: "platform:settings",
    MANAGE_USERS: "user:manage",
    VIEW_PLATFORM_ANALYTICS: "analytics:platform",
    CONFIGURE_PAYMENTS: "payment:configure",
    MANAGE_PLATFORM_SEO: "seo:platform",
    PUBLISH_PLATFORM_STORY: "story:publish_platform",
    FEATURE_STORY: "story:feature",
}

/**
 * base permissions granted to ordinary readers
 */
const READER_PERMISSIONS = [
    PERMISSIONS.READ_BLOG,
    PERMISSIONS.READ_STORY_PREVIEW,
    PERMISSIONS.PURCHASE_STORY,
    PERMISSIONS.SUBSCRIBE_PLATFORM,
    PERMISSIONS.CREATE_COMMENT,
    PERMISSIONS.CREATE_REPORT,
]

/**
 * writer permissions include full reader rights plus authoring tools
 */
const WRITER_PERMISSIONS = [
    ...READER_PERMISSIONS,
    PERMISSIONS.WRITE_BLOG,
    PERMISSIONS.WRITE_STORY,
    PERMISSIONS.SET_STORY_PRICING,
    PERMISSIONS.CREATE_COUPON,
    PERMISSIONS.MANAGE_OWN_SEO,
    PERMISSIONS.VIEW_OWN_ANALYTICS,
]

/**
 * editorial staff can suggest edits on pending articles and inspect reported copy
 */
const EDITOR_PERMISSIONS = [
    PERMISSIONS.READ_BLOG,
    PERMISSIONS.READ_STORY_PREVIEW,
    PERMISSIONS.SUGGEST_BLOG_EDIT,
    PERMISSIONS.REVIEW_REPORTED_CONTENT,
]

/**
 * moderators handle approval queues, author discipline and report closure
 */
const MODERATOR_PERMISSIONS = [
    ...EDITOR_PERMISSIONS,
    PERMISSIONS.MODERATE_BLOG_QUEUE,
    PERMISSIONS.RESOLVE_REPORT,
    PERMISSIONS.WARN_USER,
    PERMISSIONS.BAN_USER,
]

/**
 * role to permission mapping lookup table
 */
export const ROLE_PERMISSIONS = {
    [ROLES.READER]: READER_PERMISSIONS,
    [ROLES.WRITER]: WRITER_PERMISSIONS,
    [ROLES.EDITOR]: EDITOR_PERMISSIONS,
    [ROLES.MODERATOR]: MODERATOR_PERMISSIONS,
    [ROLES.ADMIN]: Object.values(PERMISSIONS),
}

/**
 * checks if a role contains a specific permission.
 *
 * @param {string} role — user role string
 * @param {string} permission — action permission identifier
 * @returns {boolean} true if permission is granted
 */
export function hasPermission(role, permission) {
    if (!role) {
        return false
    }

    /* admin role bypasses all checks */
    if (role === ROLES.ADMIN) {
        return true
    }

    const permissions = ROLE_PERMISSIONS[role] || []
    return permissions.includes(permission)
}

/**
 * checks whether a role is considered internal staff.
 *
 * @param {string} role — user role string
 * @returns {boolean} true if editor, moderator, or admin
 */
export function isStaffRole(role) {
    return [ROLES.EDITOR, ROLES.MODERATOR, ROLES.ADMIN].includes(role)
}

/**
 * ensures an active authenticated session exists.
 * redirects to login page when called from server components or actions.
 *
 * @returns {Promise<Object>} decoded session payload
 */
export async function requireAuth() {
    const session = await getSession()

    if (!session) {
        redirect("/login")
    }

    return session
}

/**
 * asserts that the current session possesses a target role.
 * redirects to unauthorized page if check fails.
 *
 * @param {string|string[]} allowedRoles — single role or array of permissible roles
 * @returns {Promise<Object>} validated session
 */
export async function requireRole(allowedRoles) {
    const session = await requireAuth()
    const rolesArray = Array.isArray(allowedRoles)
        ? allowedRoles
        : [allowedRoles]

    /* admin always has clearance */
    if (session.role === ROLES.ADMIN) {
        return session
    }

    if (!rolesArray.includes(session.role)) {
        redirect("/unauthorized")
    }

    return session
}

/**
 * asserts that the active session holds a specific permission.
 * redirects to unauthorized page if permission is missing.
 *
 * @param {string} permission — required action permission
 * @returns {Promise<Object>} validated session
 */
export async function requirePermission(permission) {
    const session = await requireAuth()

    if (!hasPermission(session.role, permission)) {
        redirect("/unauthorized")
    }

    return session
}

/**
 * retrieves the full active user document from database.
 * returns null if session is missing or user was removed.
 *
 * @returns {Promise<Object|null>} user mongoose document without password
 */
export async function getCurrentUser() {
    const session = await getSession()

    if (!session?.userId) {
        return null
    }

    try {
        await connectToDatabase()
        const user = await User.findById(session.userId)
        return user
    } catch (error) {
        console.error("failed to fetch current user:", error)
        return null
    }
}
