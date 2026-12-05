/**
 * user moderation server actions — lib/actions/admin/moderate-user-action.js
 *
 * allows authorized staff to issue formal warnings (WARN_USER), suspend accounts
 * (BAN_USER), or restore suspended users via appeals (BAN_USER / HANDLE_BAN_APPEALS).
 */

"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import User from "@/lib/db/models/user"
import {
    toggleUserBanSchema,
    warnUserSchema,
} from "@/lib/admin/validation"
import {
    PERMISSIONS,
    ROLES,
    hasAnyRole,
    hasPermission,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { resolveUserRoles } from "@/lib/auth/role-mapper"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * records a formal moderation warning on a user profile.
 */
export const issueUserWarningAction = createAction({
    requiredPermissions: [PERMISSIONS.WARN_USER],
    schema: warnUserSchema,
    revalidationTags: ["users"],
    errorMessage: "failed to record user warning. please try again.",
    handler: async ({ data, session }) => {
        const { userId, reason } = data

        if (session.userId === userId) {
            throw new Error("you cannot issue a warning to your own account")
        }

        const targetUser = await User.findById(userId)
        if (!targetUser) {
            throw new Error("target user account not found")
        }

        targetUser.warningsCount = Number(targetUser.warningsCount || 0) + 1
        targetUser.warningNotes.push({
            reason,
            issuedBy: session.userId,
            createdAt: new Date(),
        })
        await targetUser.save()

        revalidatePath(ROUTES.ADMIN_USERS)
        revalidatePath(ROUTES.ADMIN_ROOT)

        return actionSuccess("formal warning recorded on account", {
            warningsCount: targetUser.warningsCount,
        })
    },
})

/**
 * suspends (bans) or reinstates (unbans) a user account based on staff clearance.
 */
export const toggleUserBanAction = createAction({
    requireAuth: true,
    schema: toggleUserBanSchema,
    revalidationTags: ["users"],
    errorMessage: "failed to update user suspension status. please try again.",
    handler: async ({ data, session }) => {
        const { userId, action, reason } = data

        if (action === "ban" && !hasPermission(session.roles, PERMISSIONS.BAN_USER)) {
            redirect(ROUTES.UNAUTHORIZED)
        }

        if (
            action === "unban"
            && !hasPermission(session.roles, PERMISSIONS.BAN_USER)
            && !hasPermission(session.roles, PERMISSIONS.HANDLE_BAN_APPEALS)
        ) {
            redirect(ROUTES.UNAUTHORIZED)
        }

        if (session.userId === userId) {
            throw new Error("you cannot modify suspension state on your own account")
        }

        const targetUser = await User.findById(userId)
        if (!targetUser) {
            throw new Error("target user account not found")
        }

        const targetActiveRoles = resolveUserRoles(targetUser)
        const targetIsAdmin = hasAnyRole(targetActiveRoles, [ROLES.ADMIN])
        const actorIsAdmin = hasAnyRole(session.roles, [ROLES.ADMIN])

        if (action === "ban" && targetIsAdmin && !actorIsAdmin) {
            throw new Error("only administrators can suspend another administrator account")
        }

        if (action === "ban") {
            targetUser.isBanned = true
            targetUser.banReason = reason
            targetUser.bannedAt = new Date()
        } else {
            targetUser.isBanned = false
            targetUser.banReason = ""
            targetUser.bannedAt = null
        }

        await targetUser.save()

        revalidatePath(ROUTES.ADMIN_USERS)
        revalidatePath(ROUTES.ADMIN_ROOT)

        return actionSuccess(
            action === "ban"
                ? "user account suspended"
                : "user suspension lifted",
            {
                isBanned: targetUser.isBanned,
            }
        )
    },
})
