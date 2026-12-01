/**
 * server role code translator — lib/auth/role-mapper.js
 *
 * maps opaque database role codes from .env to logical role keys and resolves
 * permanent + unexpired temporary roles on user documents.
 * protected by "server-only" so database codes never leave the server.
 */

import "server-only"
import { ROLES, getPrimaryRole } from "@/lib/constants/roles"
import { getEnvRoleCodes } from "@/lib/constants/server-env"

/**
 * translates a logical role key (e.g. "admin") into its opaque .env database code.
 *
 * @param {string} roleKey — logical role key from ROLES
 * @returns {string} opaque database role code
 */
export function toDbRoleCode(roleKey) {
    const codeMap = getEnvRoleCodes()
    const code = codeMap[roleKey]

    if (!code) {
        throw new Error(`unknown or unconfigured role key: "${roleKey}"`)
    }

    return code
}

/**
 * converts an array of logical role keys into opaque .env database codes.
 *
 * @param {string[]} roleKeys — list of logical role keys
 * @returns {string[]} deduplicated array of opaque db codes
 */
export function toDbRoleCodes(roleKeys = []) {
    const uniqueKeys = Array.from(new Set(roleKeys.filter(Boolean)))
    return uniqueKeys.map((roleKey) => toDbRoleCode(roleKey))
}

/**
 * translates a single opaque database code back into a logical role key.
 * returns null if the code does not match any configured role.
 *
 * @param {string} dbCode — stored role code from mongodb
 * @returns {string|null} logical role key or null
 */
export function fromDbRoleCode(dbCode) {
    if (!dbCode) {
        return null
    }

    const codeMap = getEnvRoleCodes()
    for (const [roleKey, envCode] of Object.entries(codeMap)) {
        if (envCode === dbCode) {
            return roleKey
        }
    }

    return null
}

/**
 * returns all valid opaque database role codes configured in .env.
 *
 * @returns {string[]} array of configured role codes
 */
export function getAllDbRoleCodes() {
    return Object.values(getEnvRoleCodes())
}

/**
 * resolves all active logical roles for a user document, merging permanent roles
 * and unexpired temporary role grants.
 *
 * @param {Object|null} user — mongodb user document or lean object
 * @returns {string[]} deduplicated array of active logical role keys
 */
export function resolveUserRoles(user) {
    if (!user) {
        return []
    }

    const now = new Date()
    const resolved = new Set()

    /* translate permanent roles */
    if (Array.isArray(user.roles)) {
        for (const code of user.roles) {
            const logicalKey = fromDbRoleCode(code)
            if (logicalKey) {
                resolved.add(logicalKey)
            }
        }
    }

    /* include active temporary roles whose expiration has not passed */
    if (Array.isArray(user.temporaryRoles)) {
        for (const tempGrant of user.temporaryRoles) {
            if (!tempGrant?.code || !tempGrant?.expiresAt) {
                continue
            }

            if (new Date(tempGrant.expiresAt) > now) {
                const logicalKey = fromDbRoleCode(tempGrant.code)
                if (logicalKey) {
                    resolved.add(logicalKey)
                }
            }
        }
    }

    if (resolved.size === 0) {
        resolved.add(ROLES.READER)
    }

    return Array.from(resolved)
}

/**
 * returns both the active logical roles array and primary display role for a user.
 *
 * @param {Object|null} user — mongodb user document
 * @returns {{ roles: string[], primaryRole: string }} resolved role metadata
 */
export function serializeUserRoles(user) {
    const roles = resolveUserRoles(user)
    return {
        roles,
        primaryRole: getPrimaryRole(roles),
    }
}
