/**
 * assign user roles server action — lib/actions/admin/assign-user-roles-action.js
 *
 * allows administrators to update permanent logical roles for any user account,
 * translating logical role keys into opaque .env database role codes safely.
 */

"use server"

import { revalidatePath } from "next/cache"
import User from "@/lib/db/models/user"
import { assignUserRolesSchema } from "@/lib/admin/validation"
import {
    PERMISSIONS,
    ROLE_LABELS,
    ROLES,
} from "@/lib/constants/roles"
import { ROUTES } from "@/lib/constants/routes"
import { toDbRoleCodes } from "@/lib/auth/role-mapper"
import { createAction } from "@/lib/actions/create-action"
import { actionSuccess } from "@/lib/actions/action-response"

/**
 * updates permanent role assignments on a target user document.
 */
export const assignUserRolesAction = createAction({
    requiredPermissions: [PERMISSIONS.ASSIGN_ROLES],
    schema: assignUserRolesSchema,
    revalidationTags: ["users"],
    errorMessage: "failed to update user roles. please try again.",
    handler: async ({ data, session }) => {
        const { userId, roles } = data
        const uniqueRoles = Array.from(new Set(roles))

        /* protect administrators from accidentally stripping their own admin clearance */
        if (session.userId === userId && !uniqueRoles.includes(ROLES.ADMIN)) {
            throw new Error("cannot remove your own administrator role")
        }

        const targetUser = await User.findById(userId)
        if (!targetUser) {
            throw new Error("target user account not found")
        }

        targetUser.roles = toDbRoleCodes(uniqueRoles)
        await targetUser.save()

        revalidatePath(ROUTES.ADMIN_USERS)
        revalidatePath(ROUTES.ADMIN_ROOT)

        const labelsSummary = uniqueRoles
            .map((roleKey) => ROLE_LABELS[roleKey] || roleKey)
            .join(", ")

        return actionSuccess(`roles updated: ${labelsSummary}`, {
            roles: uniqueRoles,
        })
    },
})
