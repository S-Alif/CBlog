/**
 * server role and permission guards — lib/auth/permissions.js
 *
 * server-side rbac enforcement helpers backed by centralized role constants
 * and live database role resolution for multi-role and temporary role grants.
 */

import "server-only"
import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth/session"
import { resolveUserRoles } from "@/lib/auth/role-mapper"
import connectToDatabase from "@/lib/db/connect"
import User from "@/lib/db/models/user"
import {
    ROLES,
    PERMISSIONS,
    ROLE_PERMISSIONS,
    STAFF_ROLES,
    hasPermission,
    hasAnyRole,
    isStaffRoles,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"

export {
    ROLES,
    PERMISSIONS,
    ROLE_PERMISSIONS,
    hasPermission,
    hasAnyRole,
}

/**
 * checks whether any role in the provided role list is internal operations staff.
 *
 * @param {string|string[]} userRoles — active user role keys
 * @returns {boolean} true if user holds any staff role
 */
export function isStaffRole(userRoles) {
    return isStaffRoles(userRoles)
}

/**
 * ensures an active authenticated session exists.
 * redirects to login page when called from server components or actions.
 *
 * @returns {Promise<Object>} decoded session payload
 */
export async function requireAuth() {
    const session = await getSession()

    if (!session?.userId) {
        redirect(ROUTES.LOGIN)
    }

    return session
}

/**
 * resolves the user's live roles and ban status from mongodb, ensuring
 * newly assigned or revoked temporary roles take effect immediately.
 *
 * @param {string} userId — authenticated user identifier
 * @returns {Promise<string[]>} active logical role keys
 */
async function loadLiveUserRoles(userId) {
    await connectToDatabase()

    const user = await User.findById(userId)
        .select("roles temporaryRoles isBanned")
        .lean()

    if (!user || user.isBanned) {
        redirect(ROUTES.UNAUTHORIZED)
    }

    return resolveUserRoles(user)
}

/**
 * asserts that the current user possesses at least one target role.
 * checks live database roles when staff access is evaluated.
 *
 * @param {string|string[]} allowedRoles — single role or array of permissible roles
 * @returns {Promise<Object>} session hydrated with live roles
 */
export async function requireRole(allowedRoles) {
    const session = await requireAuth()
    const liveRoles = await loadLiveUserRoles(session.userId)

    if (!hasAnyRole(liveRoles, allowedRoles)) {
        redirect(ROUTES.UNAUTHORIZED)
    }

    return {
        ...session,
        roles: liveRoles,
    }
}

/**
 * asserts that the current user holds a specific permission across their active roles.
 *
 * @param {string} permission — required action permission
 * @returns {Promise<Object>} session hydrated with live roles
 */
export async function requirePermission(permission) {
    const session = await requireAuth()
    const liveRoles = await loadLiveUserRoles(session.userId)

    if (!hasPermission(liveRoles, permission)) {
        redirect(ROUTES.UNAUTHORIZED)
    }

    return {
        ...session,
        roles: liveRoles,
    }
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

export { STAFF_ROLES }
