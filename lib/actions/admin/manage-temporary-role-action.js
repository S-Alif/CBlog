/**
 * manage temporary role grants — lib/actions/admin/manage-temporary-role-action.js
 *
 * enables administrators to issue time-boxed temporary operations clearances
 * (e.g. 7-day temporary moderator) or revoke active temporary grants early.
 */

"use server"

import { revalidatePath } from "next/cache"
import User from "@/lib/db/models/user"
import {
    grantTemporaryRoleSchema,
    revokeTemporaryRoleSchema,
} from "@/lib/admin/validation"
import {
    PERMISSIONS,
    ROLE_LABELS,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { toDbRoleCode } from "@/lib/auth/role-mapper"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * grants a time-limited temporary operations role to a user account.
 */
export const grantTemporaryRoleAction = createAction({
    requiredPermissions: [PERMISSIONS.ASSIGN_ROLES],
    schema: grantTemporaryRoleSchema,
    revalidationTags: ["users"],
    errorMessage: "failed to grant temporary role. please try again.",
    handler: async ({ data, session }) => {
        const { userId, role, durationDays, reason } = data

        const targetUser = await User.findById(userId)
        if (!targetUser) {
            throw new Error("target user account not found")
        }

        const dbCode = toDbRoleCode(role)
        const now = new Date()
        const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000)

        /* drop expired grants and replace any existing temporary grant for the same role */
        const preservedGrants = (targetUser.temporaryRoles || []).filter(
            (grant) => grant.expiresAt > now && grant.code !== dbCode
        )

        preservedGrants.push({
            code: dbCode,
            expiresAt,
            grantedBy: session.userId,
            reason,
            createdAt: now,
        })

        targetUser.temporaryRoles = preservedGrants
        await targetUser.save()

        revalidatePath(ROUTES.ADMIN_USERS)
        revalidatePath(ROUTES.ADMIN_ROOT)

        const roleLabel = ROLE_LABELS[role] || role

        return actionSuccess(
            `granted temporary ${roleLabel} access for ${durationDays} days`,
            {
                role,
                expiresAt: expiresAt.toISOString(),
            }
        )
    },
})

/**
 * revokes an active temporary role grant before its scheduled expiration.
 */
export const revokeTemporaryRoleAction = createAction({
    requiredPermissions: [PERMISSIONS.ASSIGN_ROLES],
    schema: revokeTemporaryRoleSchema,
    revalidationTags: ["users"],
    errorMessage: "failed to revoke temporary role. please try again.",
    handler: async ({ data }) => {
        const { userId, role } = data

        const targetUser = await User.findById(userId)
        if (!targetUser) {
            throw new Error("target user account not found")
        }

        const dbCode = toDbRoleCode(role)
        const now = new Date()

        targetUser.temporaryRoles = (targetUser.temporaryRoles || []).filter(
            (grant) => grant.expiresAt > now && grant.code !== dbCode
        )
        await targetUser.save()

        revalidatePath(ROUTES.ADMIN_USERS)
        revalidatePath(ROUTES.ADMIN_ROOT)

        const roleLabel = ROLE_LABELS[role] || role

        return actionSuccess(`revoked temporary ${roleLabel} grant`)
    },
})
